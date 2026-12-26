use axum::Json;
use axum::extract::State;
use serde_json::{Value, json};

use crate::auth::AuthUser;
use crate::infra::state::AppState;

/// 返回前端展示用的运行信息（不包含任何密钥或证书路径）。
pub async fn info(State(state): State<AppState>, _auth: AuthUser) -> Json<Value> {
    let incus = state.incus_client().await;
    Json(json!({
        "version": env!("CARGO_PKG_VERSION"),
        "backend_url": incus.base_url(),
        "server_cert_fingerprint": incus.server_cert_fingerprint(),
        "client_cert_fingerprint": incus.client_cert_fingerprint(),
        "session_ttl_secs": state.config.session_ttl_secs,
    }))
}
