use std::path::{Path, PathBuf};

use sqlx::SqlitePool;

use crate::config::AppConfig;
use crate::errors::{AppError, AppResult};

pub mod model;
pub mod repo;
pub mod routes;

const KEY_BACKEND_URL: &str = "backend_url";
const KEY_CERTS_CONFIGURED: &str = "certs_configured";
const KEY_IMAGE_MAX_CONCURRENT_DOWNLOADS: &str = "image_max_concurrent_downloads";

pub const DEFAULT_IMAGE_MAX_CONCURRENT_DOWNLOADS: u32 = 3;
pub const MIN_IMAGE_MAX_CONCURRENT_DOWNLOADS: u32 = 1;
pub const MAX_IMAGE_MAX_CONCURRENT_DOWNLOADS: u32 = 10;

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

pub fn image_max_concurrent_downloads_key() -> &'static str {
    KEY_IMAGE_MAX_CONCURRENT_DOWNLOADS
}

/// 读取镜像并发下载上限，未配置或值非法时回退到默认值。
pub fn parse_image_max_concurrent_downloads(raw: Option<&str>) -> u32 {
    raw.and_then(|value| value.trim().parse::<u32>().ok())
        .filter(|value| {
            (MIN_IMAGE_MAX_CONCURRENT_DOWNLOADS..=MAX_IMAGE_MAX_CONCURRENT_DOWNLOADS)
                .contains(value)
        })
        .unwrap_or(DEFAULT_IMAGE_MAX_CONCURRENT_DOWNLOADS)
}

/// 校验镜像并发下载上限。
pub fn validate_image_max_concurrent_downloads(value: u32) -> AppResult<u32> {
    if !(MIN_IMAGE_MAX_CONCURRENT_DOWNLOADS..=MAX_IMAGE_MAX_CONCURRENT_DOWNLOADS).contains(&value) {
        return Err(AppError::BadRequest(format!(
            "max_concurrent_downloads must be between {MIN_IMAGE_MAX_CONCURRENT_DOWNLOADS} and {MAX_IMAGE_MAX_CONCURRENT_DOWNLOADS}"
        )));
    }
    Ok(value)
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

    #[test]
    fn parses_image_download_limit_with_default_fallback() {
        assert_eq!(parse_image_max_concurrent_downloads(None), 3);
        assert_eq!(parse_image_max_concurrent_downloads(Some("5")), 5);
        assert_eq!(parse_image_max_concurrent_downloads(Some("0")), 3);
        assert_eq!(parse_image_max_concurrent_downloads(Some("99")), 3);
        assert_eq!(parse_image_max_concurrent_downloads(Some("abc")), 3);
    }

    #[test]
    fn validates_image_download_limit_range() {
        assert_eq!(validate_image_max_concurrent_downloads(1).expect("min"), 1);
        assert_eq!(
            validate_image_max_concurrent_downloads(10).expect("max"),
            10
        );
        assert!(validate_image_max_concurrent_downloads(0).is_err());
        assert!(validate_image_max_concurrent_downloads(11).is_err());
    }
}
