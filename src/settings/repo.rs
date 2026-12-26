use std::collections::HashMap;

use chrono::Utc;
use sqlx::SqlitePool;

use crate::errors::AppResult;

pub async fn load_all(pool: &SqlitePool) -> AppResult<HashMap<String, String>> {
    let rows: Vec<(String, String)> = sqlx::query_as("SELECT key, value FROM app_settings")
        .fetch_all(pool)
        .await?;
    Ok(rows.into_iter().collect())
}

pub async fn upsert(pool: &SqlitePool, key: &str, value: &str) -> AppResult<()> {
    let now = Utc::now().to_rfc3339();
    sqlx::query(
        "INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?) \
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
    )
    .bind(key)
    .bind(value)
    .bind(&now)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn get(pool: &SqlitePool, key: &str) -> AppResult<Option<String>> {
    let row: Option<(String,)> = sqlx::query_as("SELECT value FROM app_settings WHERE key = ?")
        .bind(key)
        .fetch_optional(pool)
        .await?;
    Ok(row.map(|(value,)| value))
}

/// 后端 API 服务配置元数据行，证书文件按 id 存放在文件系统。
#[derive(Debug, Clone, sqlx::FromRow)]
pub struct BackendProfileRow {
    pub id: String,
    pub backend_url: String,
    pub client_cert_fingerprint: String,
    pub server_cert_fingerprint: String,
    pub created_at: String,
    pub updated_at: String,
}

pub async fn list_profiles(pool: &SqlitePool) -> AppResult<Vec<BackendProfileRow>> {
    let rows = sqlx::query_as::<_, BackendProfileRow>(
        "SELECT id, backend_url, client_cert_fingerprint, server_cert_fingerprint, created_at, updated_at \
         FROM backend_profiles ORDER BY created_at ASC, id ASC",
    )
    .fetch_all(pool)
    .await?;
    Ok(rows)
}

pub async fn get_profile(pool: &SqlitePool, id: &str) -> AppResult<Option<BackendProfileRow>> {
    let row = sqlx::query_as::<_, BackendProfileRow>(
        "SELECT id, backend_url, client_cert_fingerprint, server_cert_fingerprint, created_at, updated_at \
         FROM backend_profiles WHERE id = ?",
    )
    .bind(id)
    .fetch_optional(pool)
    .await?;
    Ok(row)
}

pub async fn count_profiles(pool: &SqlitePool) -> AppResult<i64> {
    let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM backend_profiles")
        .fetch_one(pool)
        .await?;
    Ok(count)
}

pub async fn insert_profile(pool: &SqlitePool, row: &BackendProfileRow) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO backend_profiles \
         (id, backend_url, client_cert_fingerprint, server_cert_fingerprint, created_at, updated_at) \
         VALUES (?, ?, ?, ?, ?, ?)",
    )
    .bind(&row.id)
    .bind(&row.backend_url)
    .bind(&row.client_cert_fingerprint)
    .bind(&row.server_cert_fingerprint)
    .bind(&row.created_at)
    .bind(&row.updated_at)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn update_profile(
    pool: &SqlitePool,
    id: &str,
    backend_url: &str,
    client_cert_fingerprint: &str,
    server_cert_fingerprint: &str,
    updated_at: &str,
) -> AppResult<()> {
    sqlx::query(
        "UPDATE backend_profiles \
         SET backend_url = ?, client_cert_fingerprint = ?, server_cert_fingerprint = ?, updated_at = ? \
         WHERE id = ?",
    )
    .bind(backend_url)
    .bind(client_cert_fingerprint)
    .bind(server_cert_fingerprint)
    .bind(updated_at)
    .bind(id)
    .execute(pool)
    .await?;
    Ok(())
}

pub async fn delete_profile(pool: &SqlitePool, id: &str) -> AppResult<()> {
    sqlx::query("DELETE FROM backend_profiles WHERE id = ?")
        .bind(id)
        .execute(pool)
        .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::auth::seed::test_pool;

    #[tokio::test]
    async fn upsert_and_load_roundtrip() {
        let pool = test_pool().await;
        upsert(&pool, "backend_url", "https://10.0.0.2:8443")
            .await
            .expect("upsert");
        upsert(&pool, "backend_url", "https://10.0.0.3:8443")
            .await
            .expect("upsert again");
        let values = load_all(&pool).await.expect("load");
        assert_eq!(
            values.get("backend_url").map(String::as_str),
            Some("https://10.0.0.3:8443")
        );
    }

    #[tokio::test]
    async fn profile_crud_roundtrip() {
        let pool = test_pool().await;
        let row = BackendProfileRow {
            id: "profile-1".into(),
            backend_url: "https://10.0.0.2:8443".into(),
            client_cert_fingerprint: "client-fp".into(),
            server_cert_fingerprint: "server-fp".into(),
            created_at: "2026-01-01T00:00:00Z".into(),
            updated_at: "2026-01-01T00:00:00Z".into(),
        };
        insert_profile(&pool, &row).await.expect("insert");
        assert_eq!(count_profiles(&pool).await.expect("count"), 1);
        let loaded = get_profile(&pool, "profile-1")
            .await
            .expect("get")
            .expect("exists");
        assert_eq!(loaded.backend_url, row.backend_url);

        update_profile(
            &pool,
            "profile-1",
            "https://10.0.0.9:8443",
            "client-fp-2",
            "server-fp-2",
            "2026-01-02T00:00:00Z",
        )
        .await
        .expect("update");
        let loaded = get_profile(&pool, "profile-1")
            .await
            .expect("get")
            .expect("exists");
        assert_eq!(loaded.backend_url, "https://10.0.0.9:8443");
        assert_eq!(loaded.client_cert_fingerprint, "client-fp-2");

        delete_profile(&pool, "profile-1").await.expect("delete");
        assert!(
            get_profile(&pool, "profile-1")
                .await
                .expect("get")
                .is_none()
        );
    }
}
