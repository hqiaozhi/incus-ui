use std::net::SocketAddr;
use std::time::Instant;

use axum::Json;
use axum::extract::{ConnectInfo, State};
use axum::http::StatusCode;
use axum::http::header::{HeaderMap, HeaderValue, RETRY_AFTER, SET_COOKIE};
use axum::response::{IntoResponse, Response};
use serde_json::{Value, json};

use crate::audit::{AuditActor, AuditEvent, header_user_agent, record};
use crate::errors::{AppError, AppResult};
use crate::infra::state::AppState;
use crate::settings;
use crate::shared::http::{
    ACCESS_COOKIE, LEGACY_SESSION_COOKIE, REFRESH_COOKIE, access_cookie, clear_all_auth_cookies,
    extract_cookie, refresh_cookie,
};

use super::extractor::AuthUser;
use super::model::{CaptchaVerifyRequest, ChangePasswordRequest, LoginRequest, User};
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
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    Json(payload): Json<LoginRequest>,
) -> AppResult<Response> {
    let started = Instant::now();
    let ip = peer.ip().to_string();
    let user_agent = header_user_agent(&headers);
    let username = payload.username.trim().to_string();
    let path = "/api/auth/login";

    if !captcha::consume_ticket(&payload.captcha_token) {
        audit_auth(
            &state,
            login_actor(None, &username, &ip, &user_agent),
            "auth.login",
            &username,
            path,
            StatusCode::BAD_REQUEST,
            false,
            "captcha verification required",
            started,
        )
        .await;
        return Err(AppError::BadRequest("captcha verification required".into()));
    }
    if username.is_empty() || payload.password.is_empty() {
        audit_auth(
            &state,
            login_actor(None, &username, &ip, &user_agent),
            "auth.login",
            &username,
            path,
            StatusCode::BAD_REQUEST,
            false,
            "username and password are required",
            started,
        )
        .await;
        return Err(AppError::BadRequest(
            "username and password are required".into(),
        ));
    }

    let mut user = match repo::find_by_username(&state.db, &username).await? {
        Some(user) if user.active => user,
        Some(user) => {
            audit_auth(
                &state,
                login_actor(Some(&user), &username, &ip, &user_agent),
                "auth.login",
                &username,
                path,
                StatusCode::UNAUTHORIZED,
                false,
                "account disabled",
                started,
            )
            .await;
            return Err(AppError::Unauthorized);
        }
        None => {
            audit_auth(
                &state,
                login_actor(None, &username, &ip, &user_agent),
                "auth.login",
                &username,
                path,
                StatusCode::UNAUTHORIZED,
                false,
                "invalid credentials",
                started,
            )
            .await;
            return Err(AppError::Unauthorized);
        }
    };

    let valid = password::verify_password(payload.password, user.password_hash.clone()).await?;
    if !valid {
        audit_auth(
            &state,
            login_actor(Some(&user), &username, &ip, &user_agent),
            "auth.login",
            &username,
            path,
            StatusCode::UNAUTHORIZED,
            false,
            "invalid credentials",
            started,
        )
        .await;
        return Err(AppError::Unauthorized);
    }

    let session_ttl_secs =
        settings::session_ttl_secs(&state.db, state.config.session_ttl_secs).await?;
    let tokens = session::create_session(
        &state.db,
        &user,
        state.jwt_secret.as_slice(),
        session_ttl_secs,
        state.config.access_token_ttl_secs,
    )
    .await?;
    repo::update_last_login(&state.db, user.id).await?;
    user.last_login_at = Some(chrono::Utc::now().to_rfc3339());

    audit_auth(
        &state,
        login_actor(Some(&user), &username, &ip, &user_agent),
        "auth.login",
        &username,
        path,
        StatusCode::OK,
        true,
        "",
        started,
    )
    .await;

    let cookies = session_cookies(&state, &tokens);
    json_with_cookies(&cookies, json!({ "user": user }), StatusCode::OK)
}

pub async fn refresh(State(state): State<AppState>, headers: HeaderMap) -> AppResult<Response> {
    let Some(refresh_token) = extract_cookie(&headers, REFRESH_COOKIE).map(str::to_owned) else {
        return unauthorized_with_cleared_cookies(&state);
    };
    let rotated = session::refresh_session(
        &state.db,
        state.jwt_secret.as_slice(),
        &refresh_token,
        state.config.access_token_ttl_secs,
    )
    .await?;
    let Some(tokens) = rotated else {
        return unauthorized_with_cleared_cookies(&state);
    };
    let cookies = session_cookies(&state, &tokens);
    json_with_cookies(
        &cookies,
        json!({ "ok": true, "expires_in": tokens.access_max_age }),
        StatusCode::OK,
    )
}

pub async fn logout(
    State(state): State<AppState>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
) -> AppResult<Response> {
    let started = Instant::now();
    let ip = peer.ip().to_string();
    let user_agent = header_user_agent(&headers);
    let access_token = extract_cookie(&headers, ACCESS_COOKIE).map(str::to_owned);
    let refresh_token = extract_cookie(&headers, REFRESH_COOKIE).map(str::to_owned);
    let legacy_token = extract_cookie(&headers, LEGACY_SESSION_COOKIE).map(str::to_owned);
    let mut logged_user = None;
    if let Some(token) = access_token.as_deref() {
        logged_user = session::user_by_access_token(&state.db, state.jwt_secret.as_slice(), token)
            .await
            .ok()
            .flatten();
    }
    if logged_user.is_none() {
        if let Some(token) = refresh_token.as_deref() {
            logged_user =
                session::user_by_refresh_token(&state.db, state.jwt_secret.as_slice(), token)
                    .await
                    .ok()
                    .flatten();
        }
    }
    if let Some(token) = access_token.as_deref() {
        session::revoke_session_from_token(&state.db, state.jwt_secret.as_slice(), token).await?;
    }
    if let Some(token) = refresh_token.as_deref() {
        session::revoke_session_from_token(&state.db, state.jwt_secret.as_slice(), token).await?;
    }
    if let Some(token) = legacy_token.as_deref() {
        session::revoke_legacy_token(&state.db, token).await?;
    }
    if let Some(user) = logged_user.as_ref() {
        audit_auth(
            &state,
            AuditActor::from_user(user, ip, user_agent),
            "auth.logout",
            &user.username,
            "/api/auth/logout",
            StatusCode::OK,
            true,
            "",
            started,
        )
        .await;
    }
    let cookies = clear_all_auth_cookies(state.config.cookie_secure);
    json_with_cookies(&cookies, json!({ "ok": true }), StatusCode::OK)
}

pub async fn me(auth: AuthUser) -> AppResult<Json<Value>> {
    Ok(Json(json!({ "user": auth.0 })))
}

pub async fn change_password(
    State(state): State<AppState>,
    auth: AuthUser,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    Json(payload): Json<ChangePasswordRequest>,
) -> AppResult<Response> {
    let started = Instant::now();
    let ip = peer.ip().to_string();
    let user_agent = header_user_agent(&headers);
    let actor = AuditActor::from_user(&auth.0, ip, user_agent);
    let path = "/api/auth/change-password";
    let resource = auth.0.username.clone();

    let valid =
        password::verify_password(payload.current_password, auth.0.password_hash.clone()).await?;
    if !valid {
        audit_auth(
            &state,
            actor,
            "auth.change_password",
            &resource,
            path,
            StatusCode::BAD_REQUEST,
            false,
            "current password is incorrect",
            started,
        )
        .await;
        return Err(AppError::BadRequest("current password is incorrect".into()));
    }
    if let Err(err) = password::validate_password(&payload.new_password) {
        let error = err.to_string();
        audit_auth(
            &state,
            actor,
            "auth.change_password",
            &resource,
            path,
            StatusCode::BAD_REQUEST,
            false,
            &error,
            started,
        )
        .await;
        return Err(err);
    }
    let new_hash = password::hash_password(payload.new_password).await?;
    repo::update_password(&state.db, auth.0.id, &new_hash).await?;

    session::revoke_user_sessions(&state.db, auth.0.id).await?;
    let session_ttl_secs =
        settings::session_ttl_secs(&state.db, state.config.session_ttl_secs).await?;
    let tokens = session::create_session(
        &state.db,
        &auth.0,
        state.jwt_secret.as_slice(),
        session_ttl_secs,
        state.config.access_token_ttl_secs,
    )
    .await?;

    audit_auth(
        &state,
        actor,
        "auth.change_password",
        &resource,
        path,
        StatusCode::OK,
        true,
        "",
        started,
    )
    .await;

    let cookies = session_cookies(&state, &tokens);
    json_with_cookies(&cookies, json!({ "ok": true }), StatusCode::OK)
}

fn login_actor(user: Option<&User>, username: &str, ip: &str, user_agent: &str) -> AuditActor {
    match user {
        Some(user) => AuditActor::from_user(user, ip, user_agent),
        None => AuditActor::anonymous(ip, user_agent).with_username(username),
    }
}

#[allow(clippy::too_many_arguments)]
async fn audit_auth(
    state: &AppState,
    actor: AuditActor,
    action: &str,
    resource: &str,
    path: &str,
    status: StatusCode,
    success: bool,
    error: &str,
    started: Instant,
) {
    let event = AuditEvent::new(actor, "auth", action, "POST", path)
        .resource(resource)
        .outcome(status.as_u16(), success, error)
        .duration_ms(started.elapsed().as_millis().try_into().unwrap_or(u64::MAX));
    record(&state.db, &event).await;
}

fn session_cookies(state: &AppState, tokens: &session::SessionTokens) -> Vec<String> {
    vec![
        access_cookie(
            &tokens.access_token,
            tokens.access_max_age,
            state.config.cookie_secure,
        ),
        refresh_cookie(
            &tokens.refresh_token,
            tokens.refresh_max_age,
            state.config.cookie_secure,
        ),
        crate::shared::http::clear_legacy_session_cookie(state.config.cookie_secure),
    ]
}

fn unauthorized_with_cleared_cookies(state: &AppState) -> AppResult<Response> {
    let cookies = clear_all_auth_cookies(state.config.cookie_secure);
    json_with_cookies(
        &cookies,
        json!({ "error": "unauthorized" }),
        StatusCode::UNAUTHORIZED,
    )
}

fn json_with_cookies(cookies: &[String], body: Value, status: StatusCode) -> AppResult<Response> {
    let mut headers = HeaderMap::new();
    for cookie in cookies {
        let value = HeaderValue::from_str(cookie)
            .map_err(|err| AppError::Internal(format!("invalid cookie header: {err}")))?;
        headers.append(SET_COOKIE, value);
    }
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
