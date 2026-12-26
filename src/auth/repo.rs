use chrono::Utc;
use sqlx::SqlitePool;

use crate::errors::{AppError, AppResult};

use super::model::{Role, User};

const USER_COLUMNS: &str = "id, username, password_hash, display_name, role, active, \
     created_at, updated_at, last_login_at";

pub async fn find_by_username(pool: &SqlitePool, username: &str) -> AppResult<Option<User>> {
    let query = format!("SELECT {USER_COLUMNS} FROM users WHERE username = ?");
    Ok(sqlx::query_as::<_, User>(&query)
        .bind(username)
        .fetch_optional(pool)
        .await?)
}

pub async fn find_by_id(pool: &SqlitePool, id: i64) -> AppResult<Option<User>> {
    let query = format!("SELECT {USER_COLUMNS} FROM users WHERE id = ?");
    Ok(sqlx::query_as::<_, User>(&query)
        .bind(id)
        .fetch_optional(pool)
        .await?)
}

pub async fn list_users(pool: &SqlitePool) -> AppResult<Vec<User>> {
    let query = format!("SELECT {USER_COLUMNS} FROM users ORDER BY id ASC");
    Ok(sqlx::query_as::<_, User>(&query).fetch_all(pool).await?)
}

pub async fn create_user(
    pool: &SqlitePool,
    username: &str,
    password_hash: &str,
    display_name: &str,
    role: Role,
) -> AppResult<User> {
    let now = Utc::now().to_rfc3339();
    let result = sqlx::query(
        "INSERT INTO users (username, password_hash, display_name, role, active, created_at, updated_at) \
         VALUES (?, ?, ?, ?, 1, ?, ?)",
    )
    .bind(username)
    .bind(password_hash)
    .bind(display_name)
    .bind(role)
    .bind(&now)
    .bind(&now)
    .execute(pool)
    .await
    .map_err(map_write_error)?;

    find_by_id(pool, result.last_insert_rowid())
        .await?
        .ok_or_else(|| AppError::Internal("created user not found".into()))
}

pub async fn save_user(pool: &SqlitePool, user: &User) -> AppResult<()> {
    sqlx::query(
        "UPDATE users SET display_name = ?, role = ?, active = ?, password_hash = ?, updated_at = ? WHERE id = ?",
    )
    .bind(&user.display_name)
    .bind(user.role)
    .bind(user.active)
    .bind(&user.password_hash)
    .bind(Utc::now().to_rfc3339())
    .bind(user.id)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn update_password(pool: &SqlitePool, id: i64, password_hash: &str) -> AppResult<()> {
    sqlx::query("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?")
        .bind(password_hash)
        .bind(Utc::now().to_rfc3339())
        .bind(id)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn update_last_login(pool: &SqlitePool, id: i64) -> AppResult<()> {
    sqlx::query("UPDATE users SET last_login_at = ? WHERE id = ?")
        .bind(Utc::now().to_rfc3339())
        .bind(id)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn delete_user(pool: &SqlitePool, id: i64) -> AppResult<()> {
    sqlx::query("DELETE FROM users WHERE id = ?")
        .bind(id)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn count_active_admins(pool: &SqlitePool) -> AppResult<i64> {
    let count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM users WHERE role = 'admin' AND active = 1")
            .fetch_one(pool)
            .await?;
    Ok(count)
}

fn map_write_error(err: sqlx::Error) -> AppError {
    if let sqlx::Error::Database(db_err) = &err
        && db_err.is_unique_violation()
    {
        return AppError::Conflict("username already exists".into());
    }
    AppError::from(err)
}
