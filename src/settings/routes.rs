use std::time::Duration;

use axum::Json;
use axum::extract::State;

use crate::auth::AuthUser;
use crate::errors::{AppError, AppResult};
use crate::incus::IncusClient;
use crate::infra::state::AppState;

use super::model::{
    BackendSettings, BackendTestResult, ImageSettings, UpdateBackendRequest,
    UpdateImageSettingsRequest,
};
use super::repo;
use super::{
    backend_url_key, certs_configured_key, image_max_concurrent_downloads_key,
    parse_image_max_concurrent_downloads, runtime_cert_dir, validate_backend_url,
    validate_image_max_concurrent_downloads, write_runtime_certs,
};

const TEST_TIMEOUT_SECS: u64 = 10;

pub async fn get_backend(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<BackendSettings>> {
    auth.require_admin()?;
    let client = state.incus_client().await;
    Ok(Json(build_view(&state, client.as_ref()).await?))
}

pub async fn update_backend(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(payload): Json<UpdateBackendRequest>,
) -> AppResult<Json<BackendSettings>> {
    auth.require_admin()?;
    let backend_url = validate_backend_url(&payload.backend_url)?;

    let runtime_dir = runtime_cert_dir(&state.config);
    let client_cert = resolve_pem(
        payload.client_cert_pem,
        runtime_dir.join("incus-client.crt"),
        "client_cert_pem",
    )?;
    let client_key = resolve_pem(
        payload.client_key_pem,
        runtime_dir.join("incus-client.key"),
        "client_key_pem",
    )?;
    let server_cert = resolve_pem(
        payload.server_cert_pem,
        runtime_dir.join("incus-server.crt"),
        "server_cert_pem",
    )?;

    let client = IncusClient::from_pem(&backend_url, &client_cert, &client_key, &server_cert)
        .map_err(|err| AppError::BadRequest(format!("invalid backend configuration: {err}")))?;

    write_runtime_certs(&runtime_dir, &client_cert, &client_key, &server_cert)?;

    repo::upsert(&state.db, backend_url_key(), &backend_url).await?;
    repo::upsert(&state.db, certs_configured_key(), "1").await?;

    *state.incus.write().await = Some(client.clone());
    tracing::info!(backend = %backend_url, "backend connection settings updated");
    Ok(Json(build_view(&state, Some(&client)).await?))
}

pub async fn test_backend(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<BackendTestResult>> {
    auth.require_admin()?;
    let Some(client) = state.incus_client().await else {
        return Ok(Json(BackendTestResult {
            ok: false,
            status: None,
            server_version: None,
            error: Some(
                "backend is not configured; enter the API URL and upload the PEM files first"
                    .into(),
            ),
        }));
    };
    let url = format!("{}/1.0", client.base_url().trim_end_matches('/'));

    let request = client.http().get(url).send();
    let result = match tokio::time::timeout(Duration::from_secs(TEST_TIMEOUT_SECS), request).await {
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
            let version = body
                .as_ref()
                .and_then(|value| value.pointer("/metadata/environment/server_version"))
                .and_then(|value| value.as_str())
                .map(str::to_string);
            BackendTestResult {
                ok: status.is_success(),
                status: Some(status.as_u16()),
                server_version: version,
                error: if status.is_success() {
                    None
                } else {
                    Some(format!("backend responded with HTTP {}", status.as_u16()))
                },
            }
        }
    };
    Ok(Json(result))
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

async fn build_view(state: &AppState, client: Option<&IncusClient>) -> AppResult<BackendSettings> {
    let (backend_url, server_cert_fingerprint, client_cert_fingerprint, cert_source) = match client
    {
        Some(client) => (
            client.base_url().to_string(),
            client.server_cert_fingerprint().to_string(),
            client.client_cert_fingerprint().to_string(),
            "stored",
        ),
        None => (
            repo::get(&state.db, backend_url_key())
                .await?
                .unwrap_or_default(),
            String::new(),
            String::new(),
            "none",
        ),
    };
    Ok(BackendSettings {
        backend_url,
        server_cert_fingerprint,
        client_cert_fingerprint,
        cert_source: cert_source.into(),
        updated_at: repo::updated_at(&state.db).await?,
    })
}

/// 优先使用本次提交的 PEM，留空时回退读取已保存的运行时证书；均不存在时返回明确的 400 提示。
fn resolve_pem(
    incoming: Option<String>,
    existing_path: std::path::PathBuf,
    field: &str,
) -> AppResult<String> {
    if let Some(value) = incoming.filter(|value| !value.trim().is_empty()) {
        return Ok(value);
    }
    match std::fs::read_to_string(&existing_path) {
        Ok(value) if !value.trim().is_empty() => Ok(value),
        _ => Err(AppError::BadRequest(format!(
            "{field} is not configured; please upload the corresponding PEM content"
        ))),
    }
}
