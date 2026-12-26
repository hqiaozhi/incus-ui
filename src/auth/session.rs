use chrono::Utc;
use rand::RngCore;
use sha2::{Digest, Sha256};
use sqlx::SqlitePool;

use crate::errors::AppResult;

use super::model::User;

const SESSION_QUERY: &str = "SELECT u.id, u.username, u.password_hash, u.display_name, u.role, \
     u.active, u.created_at, u.updated_at, u.last_login_at \
     FROM sessions s JOIN users u ON u.id = s.user_id \
     WHERE s.token_hash = ? AND s.expires_at > ?";

pub fn generate_token() -> String {
    let mut bytes = [0u8; 32];
    rand::rngs::OsRng.fill_bytes(&mut bytes);
    hex::encode(bytes)
}

/// 数据库只存令牌的 SHA-256 哈希。
pub fn hash_token(token: &str) -> String {
    hex::encode(Sha256::digest(token.as_bytes()))
}

pub async fn create_session(pool: &SqlitePool, user_id: i64, ttl_secs: i64) -> AppResult<String> {
    let token = generate_token();
    let now = Utc::now();
    let expires_at = now.timestamp() + ttl_secs;

    sqlx::query(
        "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    )
    .bind(hash_token(&token))
    .bind(user_id)
    .bind(now.to_rfc3339())
    .bind(expires_at)
    .execute(pool)
    .await?;

    sqlx::query("DELETE FROM sessions WHERE expires_at <= ?")
        .bind(now.timestamp())
        .execute(pool)
        .await?;

    Ok(token)
}

pub async fn user_by_token(pool: &SqlitePool, token: &str) -> AppResult<Option<User>> {
    let user = sqlx::query_as::<_, User>(SESSION_QUERY)
        .bind(hash_token(token))
        .bind(Utc::now().timestamp())
        .fetch_optional(pool)
        .await?;

    match user {
        Some(user) if user.active => Ok(Some(user)),
        Some(_) => {
            revoke_session(pool, token).await?;
            Ok(None)
        }
        None => {
            sqlx::query("DELETE FROM sessions WHERE token_hash = ? AND expires_at <= ?")
                .bind(hash_token(token))
                .bind(Utc::now().timestamp())
                .execute(pool)
                .await?;
            Ok(None)
        }
    }
}

pub async fn revoke_session(pool: &SqlitePool, token: &str) -> AppResult<()> {
    sqlx::query("DELETE FROM sessions WHERE token_hash = ?")
        .bind(hash_token(token))
        .execute(pool)
        .await?;
    Ok(())
}

/// 撤销用户会话；keep_token 指定时保留该会话（改密后重新签发时会用到）。
pub async fn revoke_user_sessions(
    pool: &SqlitePool,
    user_id: i64,
    keep_token: Option<&str>,
) -> AppResult<()> {
    match keep_token {
        Some(token) => {
            sqlx::query("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?")
                .bind(user_id)
                .bind(hash_token(token))
                .execute(pool)
                .await?;
        }
        None => {
            sqlx::query("DELETE FROM sessions WHERE user_id = ?")
                .bind(user_id)
                .execute(pool)
                .await?;
        }
    }
    Ok(())
}
