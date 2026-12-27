use std::path::PathBuf;

use crate::cli::Cli;

/// 服务运行配置，优先级：命令行参数 > 环境变量/.env > 默认值。
#[derive(Debug, Clone)]
pub struct AppConfig {
    pub bind_addr: String,
    pub database_path: PathBuf,
    pub web_dir: Option<PathBuf>,
    pub session_ttl_secs: i64,
    pub access_token_ttl_secs: i64,
    pub cookie_secure: bool,
    pub audit_retention_days: i64,
    pub log_level: String,
}

#[derive(Debug, thiserror::Error)]
pub enum ConfigError {
    #[error("invalid configuration value for {key}: {reason}")]
    InvalidValue { key: &'static str, reason: String },
}

impl AppConfig {
    pub fn from_cli(cli: Cli) -> Result<Self, ConfigError> {
        let data_dir = default_data_dir();
        Ok(Self {
            bind_addr: cli
                .bind
                .filter(|value| !value.trim().is_empty())
                .unwrap_or_else(|| env_or("INCUS_UI_BIND", "0.0.0.0:18628")),
            database_path: cli
                .database
                .or_else(|| env_optional_path("INCUS_UI_DATABASE"))
                .unwrap_or_else(|| data_dir.join("incus-ui.db")),
            web_dir: cli
                .web_dir
                .or_else(|| env_optional_path("INCUS_UI_WEB_DIR")),
            session_ttl_secs: match cli.session_ttl_secs {
                Some(value) => value,
                None => parse_i64("INCUS_UI_SESSION_TTL_SECS", 86_400)?,
            },
            access_token_ttl_secs: parse_i64("INCUS_UI_ACCESS_TOKEN_TTL_SECS", 900)?
                .clamp(30, 3600),
            cookie_secure: match cli.cookie_secure {
                Some(value) => value,
                None => parse_bool("INCUS_UI_COOKIE_SECURE", false)?,
            },
            audit_retention_days: parse_i64("INCUS_UI_AUDIT_RETENTION_DAYS", 180)?.max(1),
            log_level: cli
                .log_level
                .filter(|value| !value.trim().is_empty())
                .unwrap_or_else(|| env_or("RUST_LOG", "incus_ui=info,tower_http=warn")),
        })
    }
}

fn default_data_dir() -> PathBuf {
    std::env::var_os("HOME")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."))
        .join(".local/share/incus-ui")
}

fn env_or(key: &str, default: &str) -> String {
    std::env::var(key)
        .ok()
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| default.to_string())
}

fn env_optional_path(key: &str) -> Option<PathBuf> {
    std::env::var(key)
        .ok()
        .filter(|value| !value.trim().is_empty())
        .map(PathBuf::from)
}

fn parse_i64(key: &'static str, default: i64) -> Result<i64, ConfigError> {
    match std::env::var(key) {
        Ok(raw) if !raw.trim().is_empty() => {
            raw.trim()
                .parse::<i64>()
                .map_err(|err| ConfigError::InvalidValue {
                    key,
                    reason: err.to_string(),
                })
        }
        _ => Ok(default),
    }
}

fn parse_bool(key: &'static str, default: bool) -> Result<bool, ConfigError> {
    match std::env::var(key) {
        Ok(raw) if !raw.trim().is_empty() => match raw.trim().to_ascii_lowercase().as_str() {
            "1" | "true" | "yes" | "on" => Ok(true),
            "0" | "false" | "no" | "off" => Ok(false),
            other => Err(ConfigError::InvalidValue {
                key,
                reason: format!("expected boolean, got `{other}`"),
            }),
        },
        _ => Ok(default),
    }
}
