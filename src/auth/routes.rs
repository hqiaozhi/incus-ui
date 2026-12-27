use std::net::SocketAddr;

use axum::Json;
use axum::extract::{ConnectInfo, State};
use axum::http::StatusCode;
use axum::http::header::{HeaderMap, HeaderValue, RETRY_AFTER, SET_COOKIE};
use axum::response::{IntoResponse, Response};
use serde_json::{Value, json};

use crate::errors::{AppError, AppResult};
use crate::infra::state::AppState;
use crate::settings;
use crate::shared::http::{SESSION_COOKIE, clear_session_cookie, extract_cookie, session_cookie};

use super::extractor::AuthUser;
use super::model::{CaptchaVerifyRequest, ChangePasswordRequest, LoginRequest};
use super::{captcha, password, repo, session};

fn rate_limited_response(retry_after_secs: u64) -> Response {
    let mut headers = HeaderMap::new();
    headers.insert(
        RETRY_AFTER,
        HeaderValue::from_str(&retry_after_secs.to_string())
            .unwrap_or_else(|_| HeaderValue::from_static("60")),
    );
    (
        StatusCode::TOO_MANY_REQUESTS,
        headers,
        Json(json!({
            "error": "too many captcha requests",
            "retry_after_secs": retry_after_secs,
        })),
    )
        .into_response()
}

pub async fn captcha(
    State(state): State<AppState>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
) -> AppResult<Response> {
    let client_key = peer.ip().to_string();
    let limit = settings::captcha_rate_limit_per_minute(&state.db).await?;
    if let Err(retry_after_secs) = captcha::check_rate_limit(&client_key, limit) {
        tracing::warn!(
            client_ip = %client_key,
            limit_per_minute = limit,
            retry_after_secs,
            "captcha request rate limit exceeded"
        );
        return Ok(rate_limited_response(retry_after_secs));
    }
    let challenge = captcha::create();
    Ok(Json(json!({
        "captcha_id": challenge.id,
        "image": challenge.image,
        "expires_in": challenge.expires_in,
    }))
    .into_response())
}

pub async fn captcha_verify(
    State(state): State<AppState>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    Json(payload): Json<CaptchaVerifyRequest>,
) -> AppResult<Response> {
    let client_key = format!("verify:{}", peer.ip());
    let limit = settings::captcha_rate_limit_per_minute(&state.db).await?;
    if let Err(retry_after_secs) = captcha::check_rate_limit(&client_key, limit) {
        tracing::warn!(
            client_ip = %peer.ip(),
            limit_per_minute = limit,
            retry_after_secs,
            "captcha verification rate limit exceeded"
        );
        return Ok(rate_limited_response(retry_after_secs));
    }
    if !captcha::verify(&payload.captcha_id, &payload.captcha_code) {
        return Err(AppError::BadRequest("invalid captcha".into()));
    }
    let (captcha_token, expires_in) = captcha::issue_ticket();
    Ok(Json(json!({
        "captcha_token": captcha_token,
        "expires_in": expires_in,
    }))
    .into_response())
}

pub async fn login(
    State(state): State<AppState>,
    Json(payload): Json<LoginRequest>,
) -> AppResult<Response> {
    if !captcha::consume_ticket(&payload.captcha_token) {
        return Err(AppError::BadRequest("captcha verification required".into()));
    }
    let username = payload.username.trim();
    if username.is_empty() || payload.password.is_empty() {
        return Err(AppError::BadRequest(
            "username and password are required".into(),
        ));
    }

    let mut user = match repo::find_by_username(&state.db, username).await? {
        Some(user) if user.active => user,
        _ => return Err(AppError::Unauthorized),
    };

    let valid = password::verify_password(payload.password, user.password_hash.clone()).await?;
    if !valid {
        return Err(AppError::Unauthorized);
    }

    let token = session::create_session(&state.db, user.id, state.config.session_ttl_secs).await?;
    repo::update_last_login(&state.db, user.id).await?;
    user.last_login_at = Some(chrono::Utc::now().to_rfc3339());

    let response = json_with_cookie(
        &token_cookie(&state, &token),
        json!({ "user": user }),
        StatusCode::OK,
    )?;
    Ok(response)
}

pub async fn logout(State(state): State<AppState>, headers: HeaderMap) -> AppResult<Response> {
    if let Some(token) = extract_cookie(&headers, SESSION_COOKIE).map(str::to_owned) {
        session::revoke_session(&state.db, &token).await?;
    }
    let cookie = clear_session_cookie(state.config.cookie_secure);
    json_with_cookie(&cookie, json!({ "ok": true }), StatusCode::OK)
}

pub async fn me(auth: AuthUser) -> AppResult<Json<Value>> {
    Ok(Json(json!({ "user": auth.0 })))
}

pub async fn change_password(
    State(state): State<AppState>,
    auth: AuthUser,
    headers: HeaderMap,
    Json(payload): Json<ChangePasswordRequest>,
) -> AppResult<Response> {
    let valid =
        password::verify_password(payload.current_password, auth.0.password_hash.clone()).await?;
    if !valid {
        return Err(AppError::BadRequest("current password is incorrect".into()));
    }
    password::validate_password(&payload.new_password)?;
    let new_hash = password::hash_password(payload.new_password).await?;
    repo::update_password(&state.db, auth.0.id, &new_hash).await?;

    let current_token = extract_cookie(&headers, SESSION_COOKIE).map(str::to_owned);
    session::revoke_user_sessions(&state.db, auth.0.id, current_token.as_deref()).await?;
    let token =
        session::create_session(&state.db, auth.0.id, state.config.session_ttl_secs).await?;

    json_with_cookie(
        &token_cookie(&state, &token),
        json!({ "ok": true }),
        StatusCode::OK,
    )
}

fn token_cookie(state: &AppState, token: &str) -> String {
    session_cookie(
        token,
        state.config.session_ttl_secs,
        state.config.cookie_secure,
    )
}

fn json_with_cookie(cookie: &str, body: Value, status: StatusCode) -> AppResult<Response> {
    let mut headers = HeaderMap::new();
    let value = HeaderValue::from_str(cookie)
        .map_err(|err| AppError::Internal(format!("invalid cookie header: {err}")))?;
    headers.insert(SET_COOKIE, value);
    Ok((status, headers, Json(body)).into_response())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn seed_creates_admin_that_can_login() {
        let pool = super::super::seed::test_pool().await;
        let user = repo::find_by_username(&pool, "admin")
            .await
            .expect("query")
            .expect("admin seeded");
        assert_eq!(user.role, super::super::model::Role::Admin);
        assert!(
            password::verify_password("admin123456".into(), user.password_hash)
                .await
                .expect("verify")
        );
    }
}
