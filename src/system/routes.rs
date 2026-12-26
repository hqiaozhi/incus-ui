use axum::Json;
use axum::extract::State;
use serde_json::{Value, json};

use crate::auth::AuthUser;
use crate::errors::AppResult;
use crate::infra::state::AppState;
use crate::settings::{backend_url_key, repo as settings_repo};

/// 返回前端展示用的运行信息（不包含任何密钥或证书路径）。
pub async fn info(State(state): State<AppState>, _auth: AuthUser) -> AppResult<Json<Value>> {
    let incus = state.incus_client().await;
    let (backend_url, server_fp, client_fp) = match &incus {
        Some(client) => (
            client.base_url().to_string(),
            client.server_cert_fingerprint().to_string(),
            client.client_cert_fingerprint().to_string(),
        ),
        None => (
            settings_repo::get(&state.db, backend_url_key())
                .await?
                .unwrap_or_default(),
            String::new(),
            String::new(),
        ),
    };
    Ok(Json(json!({
        "version": env!("CARGO_PKG_VERSION"),
        "backend_url": backend_url,
        "server_cert_fingerprint": server_fp,
        "client_cert_fingerprint": client_fp,
        "session_ttl_secs": state.config.session_ttl_secs,
    })))
}
