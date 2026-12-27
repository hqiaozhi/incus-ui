use chrono::Utc;
use sha2::{Digest, Sha256};
use sqlx::SqlitePool;

use crate::errors::AppResult;

use super::jwt::{self, ACCESS_TOKEN_TYPE, REFRESH_TOKEN_TYPE};
use super::model::User;

const SESSION_QUERY: &str = "SELECT u.id, u.username, u.password_hash, u.display_name, u.role, \
     u.active, u.created_at, u.updated_at, u.last_login_at \
     FROM sessions s JOIN users u ON u.id = s.user_id \
     WHERE s.token_hash = ? AND s.expires_at > ?";
const USER_BY_ID_QUERY: &str = "SELECT id, username, password_hash, display_name, role, active, \
     created_at, updated_at, last_login_at FROM users WHERE id = ?";

#[derive(Debug, Clone)]
pub struct SessionTokens {
    pub access_token: String,
    pub refresh_token: String,
    pub access_max_age: i64,
    pub refresh_max_age: i64,
}

/// 数据库只存刷新令牌的 SHA-256 哈希。
pub fn hash_token(token: &str) -> String {
    hex::encode(Sha256::digest(token.as_bytes()))
}

fn refresh_token_for(
    user: &User,
    secret: &[u8],
    issued_at: i64,
    expires_at: i64,
) -> AppResult<String> {
    let claims = jwt::refresh_claims(user.id, &user.username, user.role, issued_at, expires_at);
    jwt::sign(secret, &claims)
}

fn access_token_for(
    user: &User,
    secret: &[u8],
    session_hash: &str,
    issued_at: i64,
    expires_at: i64,
) -> AppResult<String> {
    let claims = jwt::access_claims(
        user.id,
        &user.username,
        user.role,
        session_hash,
        issued_at,
        expires_at,
    );
    jwt::sign(secret, &claims)
}

fn build_tokens(
    user: &User,
    secret: &[u8],
    session_hash: &str,
    refresh_token: String,
    now: i64,
    session_expires_at: i64,
    access_ttl_secs: i64,
) -> AppResult<SessionTokens> {
    let access_expires_at = session_expires_at.min(now + access_ttl_secs.max(1));
    let access_token = access_token_for(user, secret, session_hash, now, access_expires_at)?;
    Ok(SessionTokens {
        access_token,
        refresh_token,
        access_max_age: (access_expires_at - now).max(1),
        refresh_max_age: (session_expires_at - now).max(1),
    })
}

/// 创建登录会话：刷新令牌落库（仅保存哈希），访问令牌为短期 JWT。
pub async fn create_session(
    pool: &SqlitePool,
    user: &User,
    secret: &[u8],
    session_ttl_secs: i64,
    access_ttl_secs: i64,
) -> AppResult<SessionTokens> {
    let now = Utc::now().timestamp();
    let session_expires_at = now + session_ttl_secs.max(1);
    let refresh_token = refresh_token_for(user, secret, now, session_expires_at)?;
    let session_hash = hash_token(&refresh_token);

    sqlx::query(
        "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    )
    .bind(&session_hash)
    .bind(user.id)
    .bind(Utc::now().to_rfc3339())
    .bind(session_expires_at)
    .execute(pool)
    .await?;

    sqlx::query("DELETE FROM sessions WHERE expires_at <= ?")
        .bind(now)
        .execute(pool)
        .await?;

    build_tokens(
        user,
        secret,
        &session_hash,
        refresh_token,
        now,
        session_expires_at,
        access_ttl_secs,
    )
}

pub async fn user_by_access_token(
    pool: &SqlitePool,
    secret: &[u8],
    token: &str,
) -> AppResult<Option<User>> {
    let Some(claims) = jwt::verify(secret, token, ACCESS_TOKEN_TYPE) else {
        return Ok(None);
    };
    let Some(session_hash) = claims.sid.as_deref() else {
        return Ok(None);
    };
    let user = sqlx::query_as::<_, User>(SESSION_QUERY)
        .bind(session_hash)
        .bind(Utc::now().timestamp())
        .fetch_optional(pool)
        .await?;
    match user {
        Some(user) if user.id == claims.sub && user.active => Ok(Some(user)),
        Some(user) if user.id == claims.sub => {
            revoke_session_by_hash(pool, session_hash).await?;
            Ok(None)
        }
        _ => Ok(None),
    }
}

pub async fn user_by_refresh_token(
    pool: &SqlitePool,
    secret: &[u8],
    token: &str,
) -> AppResult<Option<User>> {
    let Some(claims) = jwt::verify(secret, token, REFRESH_TOKEN_TYPE) else {
        return Ok(None);
    };
    let token_hash = hash_token(token);
    let user = sqlx::query_as::<_, User>(SESSION_QUERY)
        .bind(&token_hash)
        .bind(Utc::now().timestamp())
        .fetch_optional(pool)
        .await?;
    match user {
        Some(user) if user.id == claims.sub && user.active => Ok(Some(user)),
        Some(user) if user.id == claims.sub => {
            revoke_session_by_hash(pool, &token_hash).await?;
            Ok(None)
        }
        _ => Ok(None),
    }
}

/// 刷新令牌轮换：旧刷新令牌立即失效，签发新的访问令牌与刷新令牌，会话绝对过期时间保持不变。
pub async fn refresh_session(
    pool: &SqlitePool,
    secret: &[u8],
    refresh_token: &str,
    access_ttl_secs: i64,
) -> AppResult<Option<SessionTokens>> {
    let Some(claims) = jwt::verify(secret, refresh_token, REFRESH_TOKEN_TYPE) else {
        return Ok(None);
    };
    let now = Utc::now().timestamp();
    let old_hash = hash_token(refresh_token);

    let mut tx = pool.begin().await?;
    let session: Option<(i64, i64)> = sqlx::query_as(
        "SELECT user_id, expires_at FROM sessions WHERE token_hash = ? AND expires_at > ?",
    )
    .bind(&old_hash)
    .bind(now)
    .fetch_optional(&mut *tx)
    .await?;
    let Some((user_id, session_expires_at)) = session else {
        tx.rollback().await?;
        return Ok(None);
    };
    if user_id != claims.sub {
        tx.rollback().await?;
        return Ok(None);
    }

    let Some(user) = sqlx::query_as::<_, User>(USER_BY_ID_QUERY)
        .bind(user_id)
        .fetch_optional(&mut *tx)
        .await?
    else {
        tx.rollback().await?;
        return Ok(None);
    };
    if !user.active {
        sqlx::query("DELETE FROM sessions WHERE user_id = ?")
            .bind(user_id)
            .execute(&mut *tx)
            .await?;
        tx.commit().await?;
        return Ok(None);
    }

    let new_refresh_token = refresh_token_for(&user, secret, now, session_expires_at)?;
    let new_hash = hash_token(&new_refresh_token);
    let deleted = sqlx::query("DELETE FROM sessions WHERE token_hash = ?")
        .bind(&old_hash)
        .execute(&mut *tx)
        .await?;
    if deleted.rows_affected() != 1 {
        tx.rollback().await?;
        return Ok(None);
    }
    sqlx::query(
        "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    )
    .bind(&new_hash)
    .bind(user.id)
    .bind(Utc::now().to_rfc3339())
    .bind(session_expires_at)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;

    Ok(Some(build_tokens(
        &user,
        secret,
        &new_hash,
        new_refresh_token,
        now,
        session_expires_at,
        access_ttl_secs,
    )?))
}

async fn revoke_session_by_hash(pool: &SqlitePool, token_hash: &str) -> AppResult<()> {
    sqlx::query("DELETE FROM sessions WHERE token_hash = ?")
        .bind(token_hash)
        .execute(pool)
        .await?;
    Ok(())
}

/// 撤销访问或刷新令牌对应的会话；签名无效时忽略。
pub async fn revoke_session_from_token(
    pool: &SqlitePool,
    secret: &[u8],
    token: &str,
) -> AppResult<()> {
    let Some(claims) = jwt::decode(secret, token) else {
        return Ok(());
    };
    match claims.typ.as_str() {
        ACCESS_TOKEN_TYPE => {
            if let Some(session_hash) = claims.sid.as_deref() {
                revoke_session_by_hash(pool, session_hash).await?;
            }
        }
        REFRESH_TOKEN_TYPE => {
            revoke_session_by_hash(pool, &hash_token(token)).await?;
        }
        _ => {}
    }
    Ok(())
}

/// 撤销旧版随机会话令牌（迁移兼容）。
pub async fn revoke_legacy_token(pool: &SqlitePool, token: &str) -> AppResult<()> {
    revoke_session_by_hash(pool, &hash_token(token)).await
}

pub async fn revoke_user_sessions(pool: &SqlitePool, user_id: i64) -> AppResult<()> {
    sqlx::query("DELETE FROM sessions WHERE user_id = ?")
        .bind(user_id)
        .execute(pool)
        .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::auth::seed::test_pool;

    #[tokio::test]
    async fn refresh_rotates_tokens_and_revokes_old_session() {
        let pool = test_pool().await;
        let user = super::super::repo::find_by_username(&pool, "admin")
            .await
            .expect("query")
            .expect("admin");
        let secret = b"0123456789abcdef0123456789abcdef";

        let initial = create_session(&pool, &user, secret, 3600, 900)
            .await
            .expect("create session");
        assert!(
            user_by_access_token(&pool, secret, &initial.access_token)
                .await
                .expect("lookup")
                .is_some()
        );

        let rotated = refresh_session(&pool, secret, &initial.refresh_token, 900)
            .await
            .expect("refresh")
            .expect("rotated");
        assert_ne!(rotated.refresh_token, initial.refresh_token);
        assert!(
            user_by_access_token(&pool, secret, &initial.access_token)
                .await
                .expect("old access")
                .is_none()
        );
        assert!(
            refresh_session(&pool, secret, &initial.refresh_token, 900)
                .await
                .expect("reuse old refresh")
                .is_none()
        );
        assert!(
            user_by_access_token(&pool, secret, &rotated.access_token)
                .await
                .expect("new access")
                .is_some()
        );

        revoke_session_from_token(&pool, secret, &rotated.refresh_token)
            .await
            .expect("revoke");
        assert!(
            user_by_access_token(&pool, secret, &rotated.access_token)
                .await
                .expect("revoked access")
                .is_none()
        );
    }
}
