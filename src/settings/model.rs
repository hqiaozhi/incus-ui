use serde::{Deserialize, Serialize};

/// 后端 API 服务配置视图：仅返回地址与指纹，不返回私钥等敏感内容。
#[derive(Debug, Clone, Serialize)]
pub struct BackendProfile {
    pub id: String,
    pub backend_url: String,
    pub client_cert_fingerprint: String,
    pub server_cert_fingerprint: String,
    pub active: bool,
    pub created_at: String,
    pub updated_at: String,
}

/// 后端 API 服务列表响应。
#[derive(Debug, Serialize)]
pub struct BackendProfileList {
    pub profiles: Vec<BackendProfile>,
}

/// 新增或更新 API 服务配置的请求体；更新时证书字段留空表示保持当前值。
#[derive(Debug, Deserialize)]
pub struct BackendProfileRequest {
    pub backend_url: String,
    #[serde(default)]
    pub client_cert_pem: Option<String>,
    #[serde(default)]
    pub client_key_pem: Option<String>,
    #[serde(default)]
    pub server_cert_pem: Option<String>,
}

/// 查看 API 服务保存的三份 PEM（仅管理员可访问）。
#[derive(Debug, Serialize)]
pub struct BackendProfileCertificates {
    pub client_cert_pem: String,
    pub client_key_pem: String,
    pub server_cert_pem: String,
}

/// 后端 mTLS 通信测试结果。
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

/// 登录安全设置视图。
#[derive(Debug, Clone, Serialize)]
pub struct SecuritySettings {
    pub captcha_rate_limit_per_minute: u32,
    pub session_ttl_secs: i64,
}

/// 更新登录安全设置的请求体。
#[derive(Debug, Deserialize)]
pub struct UpdateSecuritySettingsRequest {
    pub captcha_rate_limit_per_minute: u32,
    pub session_ttl_secs: i64,
}
