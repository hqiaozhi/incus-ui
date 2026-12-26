use std::path::{Path, PathBuf};

use sqlx::SqlitePool;

use crate::config::AppConfig;
use crate::errors::{AppError, AppResult};

pub mod model;
pub mod repo;
pub mod routes;

const KEY_BACKEND_URL: &str = "backend_url";
const KEY_CERTS_CONFIGURED: &str = "certs_configured";

/// 运行时证书目录，与通过环境变量配置的默认证书路径隔离。
pub fn runtime_cert_dir(config: &AppConfig) -> PathBuf {
    let base = config
        .database_path
        .parent()
        .filter(|path| !path.as_os_str().is_empty())
        .map(Path::to_path_buf)
        .unwrap_or_else(|| PathBuf::from("."));
    base.join("certs").join("runtime")
}

/// 启动时读取数据库中的运行时覆盖配置，未设置时保持环境变量值。
pub async fn apply_overrides(config: &mut AppConfig, pool: &SqlitePool) -> AppResult<()> {
    let values = repo::load_all(pool).await?;
    if let Some(url) = values
        .get(KEY_BACKEND_URL)
        .map(|value| value.trim())
        .filter(|value| !value.is_empty())
    {
        config.incus_backend_url = url.to_string();
    }
    if values.get(KEY_CERTS_CONFIGURED).map(String::as_str) == Some("1") {
        let dir = runtime_cert_dir(config);
        config.incus_client_cert = dir.join("incus-client.crt");
        config.incus_client_key = dir.join("incus-client.key");
        config.incus_server_cert = dir.join("incus-server.crt");
    }
    Ok(())
}

pub fn backend_url_key() -> &'static str {
    KEY_BACKEND_URL
}

pub fn certs_configured_key() -> &'static str {
    KEY_CERTS_CONFIGURED
}

/// 校验后端地址：必须为 http/https 且包含主机名。
pub fn validate_backend_url(raw: &str) -> AppResult<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(AppError::BadRequest("backend_url is required".into()));
    }
    let parsed = reqwest::Url::parse(trimmed)
        .map_err(|_| AppError::BadRequest("backend_url is not a valid URL".into()))?;
    if !matches!(parsed.scheme(), "https" | "http") {
        return Err(AppError::BadRequest(
            "backend_url must use http or https scheme".into(),
        ));
    }
    if parsed.host_str().is_none() {
        return Err(AppError::BadRequest(
            "backend_url must include a host".into(),
        ));
    }
    Ok(trimmed.trim_end_matches('/').to_string())
}

pub fn merge_pem(current: String, incoming: Option<String>) -> String {
    incoming
        .filter(|value| !value.trim().is_empty())
        .unwrap_or(current)
}

/// 写入运行时证书文件（仅属主可读写）。
pub fn write_runtime_certs(
    dir: &Path,
    client_cert: &str,
    client_key: &str,
    server_cert: &str,
) -> AppResult<()> {
    std::fs::create_dir_all(dir)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(dir, std::fs::Permissions::from_mode(0o700));
    }
    write_secret_file(&dir.join("incus-client.crt"), client_cert)?;
    write_secret_file(&dir.join("incus-client.key"), client_key)?;
    write_secret_file(&dir.join("incus-server.crt"), server_cert)?;
    Ok(())
}

fn write_secret_file(path: &Path, content: &str) -> AppResult<()> {
    std::fs::write(path, content)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(path, std::fs::Permissions::from_mode(0o600))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_backend_url() {
        assert_eq!(
            validate_backend_url("https://10.0.0.1:8443/").expect("valid"),
            "https://10.0.0.1:8443"
        );
        assert!(validate_backend_url("ftp://10.0.0.1").is_err());
        assert!(validate_backend_url("not-a-url").is_err());
        assert!(validate_backend_url("   ").is_err());
    }

    #[test]
    fn merges_pem_keeping_current_when_blank() {
        assert_eq!(merge_pem("old".into(), None), "old");
        assert_eq!(merge_pem("old".into(), Some("  ".into())), "old");
        assert_eq!(merge_pem("old".into(), Some("new".into())), "new");
    }
}
