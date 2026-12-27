use std::sync::Arc;

use sqlx::SqlitePool;
use tokio::sync::RwLock;

use crate::config::AppConfig;
use crate::errors::{AppError, AppResult};
use crate::incus::IncusClient;

#[derive(Clone)]
pub struct AppState {
    pub db: SqlitePool,
    pub config: Arc<AppConfig>,
    pub incus: Arc<RwLock<Option<IncusClient>>>,
    pub jwt_secret: Arc<Vec<u8>>,
}

impl AppState {
    /// 读取当前生效的 Incus 客户端副本；证书尚未配置时返回 None。
    pub async fn incus_client(&self) -> Option<IncusClient> {
        self.incus.read().await.clone()
    }

    /// 获取可用的 Incus 客户端，未配置后端连接时返回 503 提示先完成 Web 配置。
    pub async fn require_incus_client(&self) -> AppResult<IncusClient> {
        self.incus_client().await.ok_or_else(|| {
            AppError::ServiceUnavailable(
                "incus backend is not configured; configure the API URL and certificates in Settings -> Backend configuration".into(),
            )
        })
    }
}
