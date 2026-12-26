use std::path::PathBuf;

use clap::Parser;

/// Incus UI web server
#[derive(Debug, Parser)]
#[command(name = "incus-ui", version, about = "Incus UI web server")]
pub struct Cli {
    /// Listen address
    #[arg(short = 'b', long, value_name = "ADDR")]
    pub bind: Option<String>,
    /// SQLite database path
    #[arg(short = 'd', long, value_name = "PATH")]
    pub database: Option<PathBuf>,
    /// Frontend directory override
    #[arg(short = 'w', long, value_name = "DIR")]
    pub web_dir: Option<PathBuf>,
    /// Session TTL in seconds
    #[arg(short = 't', long, value_name = "SECS")]
    pub session_ttl_secs: Option<i64>,
    /// Use Secure cookies
    #[arg(long, value_name = "BOOL", num_args = 0..=1, default_missing_value = "true")]
    pub cookie_secure: Option<bool>,
    /// Log filter
    #[arg(short = 'l', long, value_name = "FILTER")]
    pub log_level: Option<String>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_cli_options() {
        let cli = Cli::try_parse_from([
            "incus-ui",
            "--bind",
            "127.0.0.1:9000",
            "--database",
            "/tmp/incus-ui.db",
            "--web-dir",
            "/tmp/web",
            "--session-ttl-secs",
            "120",
            "--cookie-secure",
            "--log-level",
            "debug",
        ])
        .expect("cli should parse");

        assert_eq!(cli.bind.as_deref(), Some("127.0.0.1:9000"));
        assert_eq!(
            cli.database.as_deref(),
            Some(std::path::Path::new("/tmp/incus-ui.db"))
        );
        assert_eq!(
            cli.web_dir.as_deref(),
            Some(std::path::Path::new("/tmp/web"))
        );
        assert_eq!(cli.session_ttl_secs, Some(120));
        assert_eq!(cli.cookie_secure, Some(true));
        assert_eq!(cli.log_level.as_deref(), Some("debug"));
    }

    #[test]
    fn parses_cookie_secure_explicit_value() {
        let cli =
            Cli::try_parse_from(["incus-ui", "--cookie-secure=false"]).expect("cli should parse");
        assert_eq!(cli.cookie_secure, Some(false));
    }
}
