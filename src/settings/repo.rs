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

pub async fn updated_at(pool: &SqlitePool) -> AppResult<Option<String>> {
    let row: Option<(String,)> =
        sqlx::query_as("SELECT MAX(updated_at) FROM app_settings WHERE key IN (?, ?)")
            .bind(super::backend_url_key())
            .bind(super::certs_configured_key())
            .fetch_optional(pool)
            .await?;
    Ok(row.map(|(value,)| value).filter(|value| !value.is_empty()))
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
        assert!(updated_at(&pool).await.expect("updated_at").is_some());
    }
}
