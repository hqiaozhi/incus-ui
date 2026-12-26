use serde::{Deserialize, Serialize};

/// 后端连接配置视图：仅返回指纹，不返回私钥等敏感内容。
#[derive(Debug, Clone, Serialize)]
pub struct BackendSettings {
    pub backend_url: String,
    pub server_cert_fingerprint: String,
    pub client_cert_fingerprint: String,
    pub cert_source: String,
    pub updated_at: Option<String>,
}

/// 更新后端连接配置的请求体；证书字段留空表示保持当前值。
#[derive(Debug, Deserialize)]
pub struct UpdateBackendRequest {
    pub backend_url: String,
    #[serde(default)]
    pub client_cert_pem: Option<String>,
    #[serde(default)]
    pub client_key_pem: Option<String>,
    #[serde(default)]
    pub server_cert_pem: Option<String>,
}

/// 后端连通性测试结果。
#[derive(Debug, Serialize)]
pub struct BackendTestResult {
    pub ok: bool,
    pub status: Option<u16>,
    pub server_version: Option<String>,
    pub error: Option<String>,
}

/// 镜像设置视图。
#[derive(Debug, Clone, Serialize)]
pub struct ImageSettings {
    pub max_concurrent_downloads: u32,
}

/// 更新镜像设置的请求体。
#[derive(Debug, Deserialize)]
pub struct UpdateImageSettingsRequest {
    pub max_concurrent_downloads: u32,
}
