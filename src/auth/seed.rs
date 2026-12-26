use sqlx::SqlitePool;

use crate::errors::AppResult;

use super::model::Role;
use super::password::hash_password;
use super::repo;

pub const DEFAULT_ADMIN_USERNAME: &str = "admin";
pub const DEFAULT_ADMIN_PASSWORD: &str = "admin123456";

/// 首次启动时播种默认管理员；已有管理员则保持不变。
pub async fn ensure_default_admin(pool: &SqlitePool) -> AppResult<()> {
    if repo::count_active_admins(pool).await? > 0 {
        return Ok(());
    }
    if repo::find_by_username(pool, DEFAULT_ADMIN_USERNAME)
        .await?
        .is_some()
    {
        return Ok(());
    }

    let password_hash = hash_password(DEFAULT_ADMIN_PASSWORD.to_string()).await?;
    let user = repo::create_user(
        pool,
        DEFAULT_ADMIN_USERNAME,
        &password_hash,
        "Administrator",
        Role::Admin,
    )
    .await?;
    tracing::info!(username = %user.username, "seeded default administrator account");
    Ok(())
}

/// 测试辅助：初始化内存数据库并播种管理员。
#[cfg(test)]
pub async fn test_pool() -> SqlitePool {
    let options = sqlx::sqlite::SqliteConnectOptions::new()
        .filename(":memory:")
        .foreign_keys(true);
    let pool = sqlx::sqlite::SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(options)
        .await
        .expect("memory db");
    sqlx::migrate!("./migrations")
        .run(&pool)
        .await
        .expect("migrate");
    ensure_default_admin(&pool).await.expect("seed");
    pool
}
