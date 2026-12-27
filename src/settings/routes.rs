use std::time::Duration;

use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use chrono::Utc;

use crate::auth::AuthUser;
use crate::errors::{AppError, AppResult};
use crate::incus::IncusClient;
use crate::infra::state::AppState;

use super::model::{
    BackendProfile, BackendProfileCertificates, BackendProfileList, BackendProfileRequest,
    BackendTestResult, ImageSettings, SecuritySettings, UpdateImageSettingsRequest,
    UpdateSecuritySettingsRequest,
};
use super::repo::{self, BackendProfileRow};
use super::{
    active_backend_id, active_backend_id_key, captcha_rate_limit_per_minute_key,
    generate_profile_id, image_max_concurrent_downloads_key, parse_captcha_rate_limit_per_minute,
    parse_image_max_concurrent_downloads, parse_session_ttl_secs, profile_cert_dir,
    read_profile_certs, remove_profile_certs, session_ttl_secs_key, validate_backend_url,
    validate_captcha_rate_limit_per_minute, validate_image_max_concurrent_downloads,
    validate_session_ttl_secs, write_profile_certs,
};

const TEST_TIMEOUT_SECS: u64 = 10;

pub async fn list_backends(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<BackendProfileList>> {
    auth.require_admin()?;
    let active_id = active_backend_id(&state.db).await?;
    let rows = repo::list_profiles(&state.db).await?;
    let profiles = rows
        .into_iter()
        .map(|row| profile_view(row, active_id.as_deref()))
        .collect();
    Ok(Json(BackendProfileList { profiles }))
}

pub async fn create_backend(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(payload): Json<BackendProfileRequest>,
) -> AppResult<Json<BackendProfile>> {
    auth.require_admin()?;
    let backend_url = validate_backend_url(&payload.backend_url)?;
    let client_cert = required_pem(payload.client_cert_pem, "client_cert_pem")?;
    let client_key = required_pem(payload.client_key_pem, "client_key_pem")?;
    let server_cert = required_pem(payload.server_cert_pem, "server_cert_pem")?;
    let client = IncusClient::from_pem(&backend_url, &client_cert, &client_key, &server_cert)
        .map_err(|err| AppError::BadRequest(format!("invalid backend configuration: {err}")))?;

    let id = generate_profile_id();
    let dir = profile_cert_dir(&state.config, &id);
    write_profile_certs(&dir, &client_cert, &client_key, &server_cert)?;
    let now = Utc::now().to_rfc3339();
    let row = BackendProfileRow {
        id: id.clone(),
        backend_url: backend_url.clone(),
        client_cert_fingerprint: client.client_cert_fingerprint().to_string(),
        server_cert_fingerprint: client.server_cert_fingerprint().to_string(),
        created_at: now.clone(),
        updated_at: now,
    };
    if let Err(err) = repo::insert_profile(&state.db, &row).await {
        let _ = remove_profile_certs(&state.config, &id);
        return Err(err);
    }

    let existing_active = active_backend_id(&state.db).await?;
    let became_active = existing_active.is_none();
    if became_active {
        repo::upsert(&state.db, active_backend_id_key(), &id).await?;
        *state.incus.write().await = Some(client);
    }
    tracing::info!(
        backend = %backend_url,
        profile_id = %id,
        active = became_active,
        "backend API service created"
    );
    let active_id = if became_active {
        Some(id)
    } else {
        existing_active
    };
    Ok(Json(profile_view(row, active_id.as_deref())))
}

pub async fn update_backend(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<String>,
    Json(payload): Json<BackendProfileRequest>,
) -> AppResult<Json<BackendProfile>> {
    auth.require_admin()?;
    let Some(existing) = repo::get_profile(&state.db, &id).await? else {
        return Err(AppError::NotFound(format!(
            "backend profile {id} not found"
        )));
    };
    let backend_url = validate_backend_url(&payload.backend_url)?;
    let (stored_cert, stored_key, stored_server) = read_profile_certs(&state.config, &existing.id)?;
    let client_cert = optional_pem(payload.client_cert_pem).unwrap_or(stored_cert);
    let client_key = optional_pem(payload.client_key_pem).unwrap_or(stored_key);
    let server_cert = optional_pem(payload.server_cert_pem).unwrap_or(stored_server);
    let client = IncusClient::from_pem(&backend_url, &client_cert, &client_key, &server_cert)
        .map_err(|err| AppError::BadRequest(format!("invalid backend configuration: {err}")))?;

    let dir = profile_cert_dir(&state.config, &existing.id);
    write_profile_certs(&dir, &client_cert, &client_key, &server_cert)?;
    let now = Utc::now().to_rfc3339();
    repo::update_profile(
        &state.db,
        &existing.id,
        &backend_url,
        client.client_cert_fingerprint(),
        client.server_cert_fingerprint(),
        &now,
    )
    .await?;

    let active_id = active_backend_id(&state.db).await?;
    let is_active = active_id.as_deref() == Some(existing.id.as_str());
    if is_active {
        *state.incus.write().await = Some(client);
    }
    tracing::info!(
        backend = %backend_url,
        profile_id = %existing.id,
        active = is_active,
        "backend API service updated"
    );
    let row = repo::get_profile(&state.db, &existing.id)
        .await?
        .unwrap_or(existing);
    Ok(Json(profile_view(row, active_id.as_deref())))
}

pub async fn delete_backend(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<String>,
) -> AppResult<StatusCode> {
    auth.require_admin()?;
    let Some(profile) = repo::get_profile(&state.db, &id).await? else {
        return Err(AppError::NotFound(format!(
            "backend profile {id} not found"
        )));
    };
    let active_id = active_backend_id(&state.db).await?;
    if active_id.as_deref() == Some(profile.id.as_str()) {
        return Err(AppError::Conflict(
            "active backend API service cannot be deleted; activate another backend first".into(),
        ));
    }
    repo::delete_profile(&state.db, &profile.id).await?;
    remove_profile_certs(&state.config, &profile.id)?;
    tracing::info!(
        backend = %profile.backend_url,
        profile_id = %profile.id,
        "backend API service deleted"
    );
    Ok(StatusCode::NO_CONTENT)
}

pub async fn activate_backend(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<String>,
) -> AppResult<Json<BackendProfile>> {
    auth.require_admin()?;
    let Some(row) = repo::get_profile(&state.db, &id).await? else {
        return Err(AppError::NotFound(format!(
            "backend profile {id} not found"
        )));
    };
    let (client_cert, client_key, server_cert) = read_profile_certs(&state.config, &row.id)?;
    let client =
        IncusClient::from_pem(&row.backend_url, &client_cert, &client_key, &server_cert)
            .map_err(|err| AppError::BadRequest(format!("invalid backend configuration: {err}")))?;
    repo::upsert(&state.db, active_backend_id_key(), &row.id).await?;
    *state.incus.write().await = Some(client);
    tracing::info!(
        backend = %row.backend_url,
        profile_id = %row.id,
        "backend API service activated"
    );
    Ok(Json(profile_view(row, Some(&id))))
}

pub async fn get_backend_certificates(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<String>,
) -> AppResult<Json<BackendProfileCertificates>> {
    auth.require_admin()?;
    let Some(row) = repo::get_profile(&state.db, &id).await? else {
        return Err(AppError::NotFound(format!(
            "backend profile {id} not found"
        )));
    };
    let (client_cert_pem, client_key_pem, server_cert_pem) =
        read_profile_certs(&state.config, &row.id)?;
    Ok(Json(BackendProfileCertificates {
        client_cert_pem,
        client_key_pem,
        server_cert_pem,
    }))
}

pub async fn test_backend(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<String>,
) -> AppResult<Json<BackendTestResult>> {
    auth.require_admin()?;
    let Some(row) = repo::get_profile(&state.db, &id).await? else {
        return Err(AppError::NotFound(format!(
            "backend profile {id} not found"
        )));
    };
    let (client_cert, client_key, server_cert) = match read_profile_certs(&state.config, &row.id) {
        Ok(values) => values,
        Err(err) => {
            return Ok(Json(BackendTestResult {
                ok: false,
                status: None,
                server_version: None,
                error: Some(err.to_string()),
            }));
        }
    };
    let client =
        match IncusClient::from_pem(&row.backend_url, &client_cert, &client_key, &server_cert) {
            Ok(client) => client,
            Err(err) => {
                return Ok(Json(BackendTestResult {
                    ok: false,
                    status: None,
                    server_version: None,
                    error: Some(err.to_string()),
                }));
            }
        };
    Ok(Json(probe_backend(&client).await))
}

async fn probe_backend(client: &IncusClient) -> BackendTestResult {
    let url = format!("{}/1.0", client.base_url().trim_end_matches('/'));
    let request = client.http().get(url).send();
    match tokio::time::timeout(Duration::from_secs(TEST_TIMEOUT_SECS), request).await {
        Err(_) => BackendTestResult {
            ok: false,
            status: None,
            server_version: None,
            error: Some("connection timed out".into()),
        },
        Ok(Err(err)) => BackendTestResult {
            ok: false,
            status: None,
            server_version: None,
            error: Some(err.to_string()),
        },
        Ok(Ok(response)) => {
            let status = response.status();
            let body: Option<serde_json::Value> = response.json().await.ok();
            evaluate_probe(status.as_u16(), body.as_ref())
        }
    }
}

fn evaluate_probe(status: u16, body: Option<&serde_json::Value>) -> BackendTestResult {
    let metadata = body.and_then(|value| value.get("metadata"));
    let version = metadata
        .and_then(|value| value.pointer("/environment/server_version"))
        .and_then(|value| value.as_str())
        .map(str::to_string);
    let auth = metadata
        .and_then(|value| value.get("auth"))
        .and_then(|value| value.as_str());
    if !(200..300).contains(&status) {
        return BackendTestResult {
            ok: false,
            status: Some(status),
            server_version: version,
            error: Some(format!("backend responded with HTTP {status}")),
        };
    }
    if auth != Some("trusted") {
        let error = match auth {
            Some(value) => format!("client certificate is not trusted by Incus (auth={value})"),
            None => "unable to verify client certificate authentication with Incus".to_string(),
        };
        return BackendTestResult {
            ok: false,
            status: Some(status),
            server_version: version,
            error: Some(error),
        };
    }
    BackendTestResult {
        ok: true,
        status: Some(status),
        server_version: version,
        error: None,
    }
}

/// 获取镜像设置（登录用户均可读取，用于下载并发限制）。
pub async fn get_image_settings(
    State(state): State<AppState>,
    _auth: AuthUser,
) -> AppResult<Json<ImageSettings>> {
    let raw = repo::get(&state.db, image_max_concurrent_downloads_key()).await?;
    Ok(Json(ImageSettings {
        max_concurrent_downloads: parse_image_max_concurrent_downloads(raw.as_deref()),
    }))
}

/// 更新镜像设置（仅管理员）。
pub async fn update_image_settings(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(payload): Json<UpdateImageSettingsRequest>,
) -> AppResult<Json<ImageSettings>> {
    auth.require_admin()?;
    let value = validate_image_max_concurrent_downloads(payload.max_concurrent_downloads)?;
    repo::upsert(
        &state.db,
        image_max_concurrent_downloads_key(),
        &value.to_string(),
    )
    .await?;
    tracing::info!(max_concurrent_downloads = value, "image settings updated");
    Ok(Json(ImageSettings {
        max_concurrent_downloads: value,
    }))
}

/// 获取登录安全设置（仅管理员）。
pub async fn get_security_settings(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<SecuritySettings>> {
    auth.require_admin()?;
    let captcha_raw = repo::get(&state.db, captcha_rate_limit_per_minute_key()).await?;
    let ttl_raw = repo::get(&state.db, session_ttl_secs_key()).await?;
    Ok(Json(SecuritySettings {
        captcha_rate_limit_per_minute: parse_captcha_rate_limit_per_minute(captcha_raw.as_deref()),
        session_ttl_secs: parse_session_ttl_secs(ttl_raw.as_deref(), state.config.session_ttl_secs),
    }))
}

/// 更新登录安全设置（仅管理员）。
pub async fn update_security_settings(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(payload): Json<UpdateSecuritySettingsRequest>,
) -> AppResult<Json<SecuritySettings>> {
    auth.require_admin()?;
    let captcha_rate_limit_per_minute =
        validate_captcha_rate_limit_per_minute(payload.captcha_rate_limit_per_minute)?;
    let session_ttl_secs = validate_session_ttl_secs(payload.session_ttl_secs)?;
    repo::upsert(
        &state.db,
        captcha_rate_limit_per_minute_key(),
        &captcha_rate_limit_per_minute.to_string(),
    )
    .await?;
    repo::upsert(
        &state.db,
        session_ttl_secs_key(),
        &session_ttl_secs.to_string(),
    )
    .await?;
    tracing::info!(
        captcha_rate_limit_per_minute,
        session_ttl_secs,
        "security settings updated"
    );
    Ok(Json(SecuritySettings {
        captcha_rate_limit_per_minute,
        session_ttl_secs,
    }))
}

fn profile_view(row: BackendProfileRow, active_id: Option<&str>) -> BackendProfile {
    BackendProfile {
        active: active_id == Some(row.id.as_str()),
        id: row.id,
        backend_url: row.backend_url,
        client_cert_fingerprint: row.client_cert_fingerprint,
        server_cert_fingerprint: row.server_cert_fingerprint,
        created_at: row.created_at,
        updated_at: row.updated_at,
    }
}

fn required_pem(incoming: Option<String>, field: &str) -> AppResult<String> {
    optional_pem(incoming).ok_or_else(|| {
        AppError::BadRequest(format!(
            "{field} is required; please paste the corresponding PEM content"
        ))
    })
}

fn optional_pem(incoming: Option<String>) -> Option<String> {
    incoming
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn probe_requires_trusted_client_certificate() {
        let untrusted = json!({
            "metadata": {
                "auth": "untrusted",
                "environment": { "server_version": "6.0.4" }
            }
        });
        let result = evaluate_probe(200, Some(&untrusted));
        assert!(!result.ok);
        assert_eq!(result.server_version.as_deref(), Some("6.0.4"));
        assert!(result.error.unwrap().contains("not trusted"));

        let trusted = json!({
            "metadata": {
                "auth": "trusted",
                "environment": { "server_version": "6.0.4" }
            }
        });
        let result = evaluate_probe(200, Some(&trusted));
        assert!(result.ok);
        assert_eq!(result.server_version.as_deref(), Some("6.0.4"));
        assert!(result.error.is_none());
    }

    #[test]
    fn probe_reports_http_failure() {
        let result = evaluate_probe(403, Some(&json!({ "error": "not authorized" })));
        assert!(!result.ok);
        assert_eq!(result.status, Some(403));
        assert!(result.error.unwrap().contains("403"));
    }
}
