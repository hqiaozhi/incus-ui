use std::io::ErrorKind;
use std::path::{Path, PathBuf};

use chrono::Utc;
use sqlx::SqlitePool;

use crate::config::AppConfig;
use crate::errors::{AppError, AppResult};
use crate::incus::IncusClient;

pub mod model;
pub mod repo;
pub mod routes;

use repo::BackendProfileRow;

const LEGACY_KEY_BACKEND_URL: &str = "backend_url";
const KEY_ACTIVE_BACKEND_ID: &str = "active_backend_id";
const KEY_IMAGE_MAX_CONCURRENT_DOWNLOADS: &str = "image_max_concurrent_downloads";
const KEY_CAPTCHA_RATE_LIMIT_PER_MINUTE: &str = "captcha_rate_limit_per_minute";
const KEY_SESSION_TTL_SECS: &str = "session_ttl_secs";

pub const DEFAULT_IMAGE_MAX_CONCURRENT_DOWNLOADS: u32 = 3;
pub const MIN_IMAGE_MAX_CONCURRENT_DOWNLOADS: u32 = 1;
pub const MAX_IMAGE_MAX_CONCURRENT_DOWNLOADS: u32 = 10;

pub const DEFAULT_CAPTCHA_RATE_LIMIT_PER_MINUTE: u32 = 30;
pub const MIN_CAPTCHA_RATE_LIMIT_PER_MINUTE: u32 = 1;
pub const MAX_CAPTCHA_RATE_LIMIT_PER_MINUTE: u32 = 600;

pub const MIN_SESSION_TTL_SECS: i64 = 60;
pub const MAX_SESSION_TTL_SECS: i64 = 30 * 24 * 60 * 60;

fn data_base_dir(config: &AppConfig) -> PathBuf {
    config
        .database_path
        .parent()
        .filter(|path| !path.as_os_str().is_empty())
        .map(Path::to_path_buf)
        .unwrap_or_else(|| PathBuf::from("."))
}

/// 旧版单后端配置的运行时证书目录，仅用于启动时迁移历史数据。
fn legacy_runtime_cert_dir(config: &AppConfig) -> PathBuf {
    data_base_dir(config).join("certs").join("runtime")
}

/// 每个 API 服务独立的证书目录。
pub fn profile_cert_dir(config: &AppConfig, id: &str) -> PathBuf {
    data_base_dir(config)
        .join("certs")
        .join("profiles")
        .join(id)
}

pub fn active_backend_id_key() -> &'static str {
    KEY_ACTIVE_BACKEND_ID
}

pub fn image_max_concurrent_downloads_key() -> &'static str {
    KEY_IMAGE_MAX_CONCURRENT_DOWNLOADS
}

pub fn captcha_rate_limit_per_minute_key() -> &'static str {
    KEY_CAPTCHA_RATE_LIMIT_PER_MINUTE
}

pub fn session_ttl_secs_key() -> &'static str {
    KEY_SESSION_TTL_SECS
}

/// 生成 API 服务配置 ID。
pub fn generate_profile_id() -> String {
    use rand::RngCore;
    let mut bytes = [0u8; 16];
    rand::thread_rng().fill_bytes(&mut bytes);
    hex::encode(bytes)
}

pub async fn active_backend_id(pool: &SqlitePool) -> AppResult<Option<String>> {
    Ok(repo::get(pool, active_backend_id_key())
        .await?
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty()))
}

/// 当前激活 API 服务的地址；未激活时返回空字符串。
pub async fn active_backend_url(pool: &SqlitePool) -> AppResult<String> {
    let Some(id) = active_backend_id(pool).await? else {
        return Ok(String::new());
    };
    Ok(repo::get_profile(pool, &id)
        .await?
        .map(|row| row.backend_url)
        .unwrap_or_default())
}

pub async fn load_persisted_client(
    pool: &SqlitePool,
    config: &AppConfig,
) -> AppResult<Option<IncusClient>> {
    migrate_legacy_backend(pool, config).await?;

    let Some(id) = active_backend_id(pool).await? else {
        return Ok(None);
    };
    let Some(row) = repo::get_profile(pool, &id).await? else {
        tracing::warn!(profile_id = %id, "active backend profile is missing");
        return Ok(None);
    };
    let (client_cert, client_key, server_cert) = match read_profile_certs(config, &id) {
        Ok(values) => values,
        Err(err) => {
            tracing::warn!(
                backend = %row.backend_url,
                error = %err,
                "saved incus backend certificates are incomplete; starting without backend connection"
            );
            return Ok(None);
        }
    };

    match IncusClient::from_pem(&row.backend_url, &client_cert, &client_key, &server_cert) {
        Ok(client) => Ok(Some(client)),
        Err(err) => {
            tracing::warn!(
                backend = %row.backend_url,
                error = %err,
                "saved incus backend configuration is invalid; starting without backend connection"
            );
            Ok(None)
        }
    }
}

/// 将旧版单后端配置（app_settings.backend_url + certs/runtime）迁移为第一个 API 服务配置。
async fn migrate_legacy_backend(pool: &SqlitePool, config: &AppConfig) -> AppResult<()> {
    if repo::count_profiles(pool).await? > 0 {
        return Ok(());
    }
    let Some(backend_url) = repo::get(pool, LEGACY_KEY_BACKEND_URL)
        .await?
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
    else {
        return Ok(());
    };

    let dir = legacy_runtime_cert_dir(config);
    let client_cert = std::fs::read_to_string(dir.join("incus-client.crt"));
    let client_key = std::fs::read_to_string(dir.join("incus-client.key"));
    let server_cert = std::fs::read_to_string(dir.join("incus-server.crt"));
    let (Ok(client_cert), Ok(client_key), Ok(server_cert)) = (client_cert, client_key, server_cert)
    else {
        tracing::warn!(
            dir = %dir.display(),
            "legacy backend certificates are incomplete; skipping migration"
        );
        return Ok(());
    };
    let client = match IncusClient::from_pem(&backend_url, &client_cert, &client_key, &server_cert)
    {
        Ok(client) => client,
        Err(err) => {
            tracing::warn!(error = %err, "legacy backend configuration is invalid; skipping migration");
            return Ok(());
        }
    };

    let id = generate_profile_id();
    let profile_dir = profile_cert_dir(config, &id);
    if let Err(err) = write_profile_certs(&profile_dir, &client_cert, &client_key, &server_cert) {
        tracing::warn!(error = %err, dir = %profile_dir.display(), "failed to save migrated backend certificates");
        return Ok(());
    }
    let now = Utc::now().to_rfc3339();
    let row = BackendProfileRow {
        id: id.clone(),
        backend_url: backend_url.clone(),
        client_cert_fingerprint: client.client_cert_fingerprint().to_string(),
        server_cert_fingerprint: client.server_cert_fingerprint().to_string(),
        created_at: now.clone(),
        updated_at: now,
    };
    if let Err(err) = repo::insert_profile(pool, &row).await {
        let _ = remove_profile_certs(config, &id);
        tracing::warn!(error = %err, "failed to persist migrated backend profile");
        return Ok(());
    }
    repo::upsert(pool, active_backend_id_key(), &id).await?;
    tracing::info!(backend = %backend_url, profile_id = %id, "migrated legacy backend configuration");
    Ok(())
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

/// 读取图形验证码请求频率限制，未配置或值非法时回退到默认值。
pub fn parse_captcha_rate_limit_per_minute(raw: Option<&str>) -> u32 {
    raw.and_then(|value| value.trim().parse::<u32>().ok())
        .filter(|value| {
            (MIN_CAPTCHA_RATE_LIMIT_PER_MINUTE..=MAX_CAPTCHA_RATE_LIMIT_PER_MINUTE).contains(value)
        })
        .unwrap_or(DEFAULT_CAPTCHA_RATE_LIMIT_PER_MINUTE)
}

/// 校验图形验证码请求频率限制。
pub fn validate_captcha_rate_limit_per_minute(value: u32) -> AppResult<u32> {
    if !(MIN_CAPTCHA_RATE_LIMIT_PER_MINUTE..=MAX_CAPTCHA_RATE_LIMIT_PER_MINUTE).contains(&value) {
        return Err(AppError::BadRequest(format!(
            "captcha_rate_limit_per_minute must be between {MIN_CAPTCHA_RATE_LIMIT_PER_MINUTE} and {MAX_CAPTCHA_RATE_LIMIT_PER_MINUTE}"
        )));
    }
    Ok(value)
}

/// 获取当前生效的图形验证码请求频率限制（次/分钟/客户端 IP）。
pub async fn captcha_rate_limit_per_minute(pool: &SqlitePool) -> AppResult<u32> {
    let raw = repo::get(pool, captcha_rate_limit_per_minute_key()).await?;
    Ok(parse_captcha_rate_limit_per_minute(raw.as_deref()))
}

/// 读取会话有效期（秒）；未配置或值非法时回退到启动配置值。
pub fn parse_session_ttl_secs(raw: Option<&str>, fallback: i64) -> i64 {
    raw.and_then(|value| value.trim().parse::<i64>().ok())
        .filter(|value| (MIN_SESSION_TTL_SECS..=MAX_SESSION_TTL_SECS).contains(value))
        .unwrap_or(fallback)
}

/// 校验会话有效期（秒）。
pub fn validate_session_ttl_secs(value: i64) -> AppResult<i64> {
    if !(MIN_SESSION_TTL_SECS..=MAX_SESSION_TTL_SECS).contains(&value) {
        return Err(AppError::BadRequest(format!(
            "session_ttl_secs must be between {MIN_SESSION_TTL_SECS} and {MAX_SESSION_TTL_SECS}"
        )));
    }
    Ok(value)
}

/// 获取当前生效的会话有效期（秒）：Web 设置优先，未配置时回退到启动配置。
pub async fn session_ttl_secs(pool: &SqlitePool, fallback: i64) -> AppResult<i64> {
    let raw = repo::get(pool, session_ttl_secs_key()).await?;
    Ok(parse_session_ttl_secs(raw.as_deref(), fallback))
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

/// 写入某个 API 服务的三份证书文件（目录 0700、文件 0600）。
pub fn write_profile_certs(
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
    write_secret_file(&dir.join("client.crt"), client_cert)?;
    write_secret_file(&dir.join("client.key"), client_key)?;
    write_secret_file(&dir.join("server.crt"), server_cert)?;
    Ok(())
}

/// 读取某个 API 服务的三份证书文件；缺失或为空时返回明确提示。
pub fn read_profile_certs(config: &AppConfig, id: &str) -> AppResult<(String, String, String)> {
    let dir = profile_cert_dir(config, id);
    let read = |name: &str| std::fs::read_to_string(dir.join(name));
    let (Ok(client_cert), Ok(client_key), Ok(server_cert)) =
        (read("client.crt"), read("client.key"), read("server.crt"))
    else {
        return Err(AppError::BadRequest(format!(
            "stored certificates for backend {id} are incomplete; edit the API service and upload the certificates again"
        )));
    };
    if client_cert.trim().is_empty()
        || client_key.trim().is_empty()
        || server_cert.trim().is_empty()
    {
        return Err(AppError::BadRequest(format!(
            "stored certificates for backend {id} are empty; edit the API service and upload the certificates again"
        )));
    }
    Ok((client_cert, client_key, server_cert))
}

/// 删除某个 API 服务的证书目录，目录不存在时视为成功。
pub fn remove_profile_certs(config: &AppConfig, id: &str) -> AppResult<()> {
    match std::fs::remove_dir_all(profile_cert_dir(config, id)) {
        Ok(()) => Ok(()),
        Err(err) if err.kind() == ErrorKind::NotFound => Ok(()),
        Err(err) => Err(err.into()),
    }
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

    #[test]
    fn parses_captcha_rate_limit_with_default_fallback() {
        assert_eq!(parse_captcha_rate_limit_per_minute(None), 30);
        assert_eq!(parse_captcha_rate_limit_per_minute(Some("12")), 12);
        assert_eq!(parse_captcha_rate_limit_per_minute(Some("0")), 30);
        assert_eq!(parse_captcha_rate_limit_per_minute(Some("601")), 30);
        assert_eq!(parse_captcha_rate_limit_per_minute(Some("abc")), 30);
    }

    #[test]
    fn validates_captcha_rate_limit_range() {
        assert_eq!(validate_captcha_rate_limit_per_minute(1).expect("min"), 1);
        assert_eq!(
            validate_captcha_rate_limit_per_minute(600).expect("max"),
            600
        );
        assert!(validate_captcha_rate_limit_per_minute(0).is_err());
        assert!(validate_captcha_rate_limit_per_minute(601).is_err());
    }

    #[test]
    fn parses_session_ttl_with_fallback() {
        assert_eq!(parse_session_ttl_secs(None, 86_400), 86_400);
        assert_eq!(parse_session_ttl_secs(Some("3600"), 86_400), 3600);
        assert_eq!(parse_session_ttl_secs(Some("30"), 86_400), 86_400);
        assert_eq!(parse_session_ttl_secs(Some("9999999"), 86_400), 86_400);
        assert_eq!(parse_session_ttl_secs(Some("abc"), 86_400), 86_400);
    }

    #[test]
    fn validates_session_ttl_range() {
        assert_eq!(
            validate_session_ttl_secs(MIN_SESSION_TTL_SECS).expect("min"),
            MIN_SESSION_TTL_SECS
        );
        assert_eq!(
            validate_session_ttl_secs(MAX_SESSION_TTL_SECS).expect("max"),
            MAX_SESSION_TTL_SECS
        );
        assert!(validate_session_ttl_secs(MIN_SESSION_TTL_SECS - 1).is_err());
        assert!(validate_session_ttl_secs(MAX_SESSION_TTL_SECS + 1).is_err());
    }
}
