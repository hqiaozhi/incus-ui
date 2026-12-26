use std::path::PathBuf;

/// 服务运行配置，全部来自环境变量（可写在 .env 中）。
#[derive(Debug, Clone)]
pub struct AppConfig {
    pub bind_addr: String,
    pub database_path: PathBuf,
    pub web_dir: PathBuf,
    pub incus_backend_url: String,
    pub incus_client_cert: PathBuf,
    pub incus_client_key: PathBuf,
    pub incus_server_cert: PathBuf,
    pub session_ttl_secs: i64,
    pub cookie_secure: bool,
    pub log_level: String,
}

#[derive(Debug, thiserror::Error)]
pub enum ConfigError {
    #[error("invalid configuration value for {key}: {reason}")]
    InvalidValue { key: &'static str, reason: String },
}

impl AppConfig {
    pub fn from_env() -> Result<Self, ConfigError> {
        let data_dir = default_data_dir();
        Ok(Self {
            bind_addr: env_or("INCUS_UI_BIND", "0.0.0.0:8080"),
            database_path: env_path("INCUS_UI_DATABASE", data_dir.join("incus-ui.db")),
            web_dir: env_path("INCUS_UI_WEB_DIR", default_web_dir()),
            incus_backend_url: env_or("INCUS_BACKEND_URL", "https://10.168.10.230:8443"),
            incus_client_cert: env_path(
                "INCUS_CLIENT_CERT",
                data_dir.join("certs/incus-client.crt"),
            ),
            incus_client_key: env_path("INCUS_CLIENT_KEY", data_dir.join("certs/incus-client.key")),
            incus_server_cert: env_path(
                "INCUS_SERVER_CERT",
                data_dir.join("certs/incus-server.crt"),
            ),
            session_ttl_secs: parse_i64("INCUS_UI_SESSION_TTL_SECS", 86_400)?,
            cookie_secure: parse_bool("INCUS_UI_COOKIE_SECURE", false)?,
            log_level: env_or("RUST_LOG", "incus_ui=info,tower_http=warn"),
        })
    }
}

fn default_data_dir() -> PathBuf {
    std::env::var_os("HOME")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."))
        .join(".local/share/incus-ui")
}

/// 依次尝试工作目录、可执行文件同级目录与系统安装目录。
fn default_web_dir() -> PathBuf {
    let local = PathBuf::from("web/dist");
    if local.join("index.html").is_file() {
        return local;
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let beside_exe = dir.join("web/dist");
            if beside_exe.join("index.html").is_file() {
                return beside_exe;
            }
        }
    }
    let system = PathBuf::from("/usr/share/incus-ui/web");
    if system.join("index.html").is_file() {
        return system;
    }
    local
}

fn env_or(key: &str, default: &str) -> String {
    std::env::var(key)
        .ok()
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| default.to_string())
}

fn env_path(key: &str, default: PathBuf) -> PathBuf {
    std::env::var(key)
        .ok()
        .filter(|value| !value.trim().is_empty())
        .map(PathBuf::from)
        .unwrap_or(default)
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
