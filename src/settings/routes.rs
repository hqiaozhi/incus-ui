use std::time::Duration;

use axum::Json;
use axum::extract::State;

use crate::auth::AuthUser;
use crate::errors::{AppError, AppResult};
use crate::incus::IncusClient;
use crate::infra::state::AppState;

use super::model::{BackendSettings, BackendTestResult, UpdateBackendRequest};
use super::repo;
use super::{
    backend_url_key, certs_configured_key, merge_pem, runtime_cert_dir, validate_backend_url,
    write_runtime_certs,
};

const TEST_TIMEOUT_SECS: u64 = 10;

pub async fn get_backend(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<BackendSettings>> {
    auth.require_admin()?;
    let client = state.incus_client().await;
    Ok(Json(build_view(&state, &client).await?))
}

pub async fn update_backend(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(payload): Json<UpdateBackendRequest>,
) -> AppResult<Json<BackendSettings>> {
    auth.require_admin()?;
    let backend_url = validate_backend_url(&payload.backend_url)?;

    let client_cert = merge_pem(
        read_config_pem(&state.config.incus_client_cert)?,
        payload.client_cert_pem,
    );
    let client_key = merge_pem(
        read_config_pem(&state.config.incus_client_key)?,
        payload.client_key_pem,
    );
    let server_cert = merge_pem(
        read_config_pem(&state.config.incus_server_cert)?,
        payload.server_cert_pem,
    );

    let client = IncusClient::from_pem(&backend_url, &client_cert, &client_key, &server_cert)
        .map_err(|err| AppError::BadRequest(format!("invalid backend configuration: {err}")))?;

    let dir = runtime_cert_dir(&state.config);
    write_runtime_certs(&dir, &client_cert, &client_key, &server_cert)?;

    repo::upsert(&state.db, backend_url_key(), &backend_url).await?;
    repo::upsert(&state.db, certs_configured_key(), "1").await?;

    *state.incus.write().await = client.clone();
    tracing::info!(backend = %backend_url, "backend connection settings updated");
    Ok(Json(build_view(&state, &client).await?))
}

pub async fn test_backend(
    State(state): State<AppState>,
    auth: AuthUser,
) -> AppResult<Json<BackendTestResult>> {
    auth.require_admin()?;
    let client = state.incus_client().await;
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

async fn build_view(state: &AppState, client: &IncusClient) -> AppResult<BackendSettings> {
    let certs_configured = repo::get(&state.db, certs_configured_key()).await?;
    Ok(BackendSettings {
        backend_url: client.base_url().to_string(),
        server_cert_fingerprint: client.server_cert_fingerprint().to_string(),
        client_cert_fingerprint: client.client_cert_fingerprint().to_string(),
        cert_source: if certs_configured.as_deref() == Some("1") {
            "stored".into()
        } else {
            "file".into()
        },
        updated_at: repo::updated_at(&state.db).await?,
    })
}

fn read_config_pem(path: &std::path::Path) -> AppResult<String> {
    std::fs::read_to_string(path).map_err(|err| {
        AppError::Internal(format!(
            "failed to read certificate {}: {err}",
            path.display()
        ))
    })
}
