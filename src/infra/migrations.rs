use std::borrow::Cow;

use sqlx::SqlitePool;
use sqlx::migrate::{MigrateError, Migration, MigrationType, Migrator};

/// 版本 1：用户表与会话表。
const MIGRATION_0001_INIT: &str = r#####"-- 用户表：Web 控制台账号
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_login_at TEXT
);

-- 会话表：只保存令牌哈希，不保存明文令牌
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
"#####;

/// 版本 2：运行时设置表。
const MIGRATION_0002_APP_SETTINGS: &str = r#####"-- 运行时设置表：覆盖环境变量中的后端连接配置
CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
"#####;

/// 版本 3：多个后端 API 服务配置。
const MIGRATION_0003_BACKEND_PROFILES: &str = r#####"-- 后端 API 服务配置表：证书文件保存在文件系统，表内仅记录元数据与指纹
CREATE TABLE IF NOT EXISTS backend_profiles (
    id TEXT PRIMARY KEY,
    backend_url TEXT NOT NULL,
    client_cert_fingerprint TEXT NOT NULL,
    server_cert_fingerprint TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
"#####;

/// 版本 4：审计日志表。
const MIGRATION_0004_AUDIT_LOGS: &str = r#####"CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL,
    user_id INTEGER,
    username TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT '',
    module TEXT NOT NULL DEFAULT '',
    action TEXT NOT NULL DEFAULT '',
    resource TEXT NOT NULL DEFAULT '',
    project TEXT NOT NULL DEFAULT '',
    http_method TEXT NOT NULL DEFAULT '',
    request_path TEXT NOT NULL DEFAULT '',
    query_string TEXT NOT NULL DEFAULT '',
    ip TEXT NOT NULL DEFAULT '',
    user_agent TEXT NOT NULL DEFAULT '',
    status_code INTEGER NOT NULL DEFAULT 0,
    success INTEGER NOT NULL DEFAULT 1,
    error TEXT NOT NULL DEFAULT '',
    duration_ms INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_username ON audit_logs(username);
CREATE INDEX IF NOT EXISTS idx_audit_logs_module ON audit_logs(module);
CREATE INDEX IF NOT EXISTS idx_audit_logs_success ON audit_logs(success);
"#####;

/// 以 Rust 代码内嵌的迁移集合执行 SQLite 迁移。
///
/// 迁移 SQL 直接保存在本文件中，校验和与历史 `.sql` 迁移保持一致，
/// 已有数据库可以无缝升级；不再依赖 `migrations/` 目录下的脚本文件。
pub async fn run(pool: &SqlitePool) -> Result<(), MigrateError> {
    Migrator {
        migrations: Cow::Owned(vec![
            Migration::new(
                1,
                Cow::Borrowed("init"),
                MigrationType::Simple,
                Cow::Borrowed(MIGRATION_0001_INIT),
                false,
            ),
            Migration::new(
                2,
                Cow::Borrowed("app settings"),
                MigrationType::Simple,
                Cow::Borrowed(MIGRATION_0002_APP_SETTINGS),
                false,
            ),
            Migration::new(
                3,
                Cow::Borrowed("backend profiles"),
                MigrationType::Simple,
                Cow::Borrowed(MIGRATION_0003_BACKEND_PROFILES),
                false,
            ),
            Migration::new(
                4,
                Cow::Borrowed("audit logs"),
                MigrationType::Simple,
                Cow::Borrowed(MIGRATION_0004_AUDIT_LOGS),
                false,
            ),
        ]),
        ignore_missing: false,
        locking: true,
        no_tx: false,
    }
    .run(pool)
    .await
}

#[cfg(test)]
mod tests {
    use super::*;
    use sqlx::sqlite::SqlitePoolOptions;

    #[tokio::test]
    async fn applies_embedded_migrations_on_fresh_database() {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .expect("connect");
        run(&pool).await.expect("migrate");
        run(&pool).await.expect("migrate idempotent");

        for table in [
            "users",
            "sessions",
            "app_settings",
            "backend_profiles",
            "audit_logs",
        ] {
            let count: i64 = sqlx::query_scalar(
                "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = ?",
            )
            .bind(table)
            .fetch_one(&pool)
            .await
            .expect("query sqlite_master");
            assert_eq!(count, 1, "missing table {table}");
        }

        let versions: Vec<i64> =
            sqlx::query_scalar("SELECT version FROM _sqlx_migrations ORDER BY version")
                .fetch_all(&pool)
                .await
                .expect("query migrations");
        assert_eq!(versions, vec![1, 2, 3, 4]);
    }
}
