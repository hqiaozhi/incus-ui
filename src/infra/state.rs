use std::sync::Arc;

use sqlx::SqlitePool;
use tokio::sync::RwLock;

use crate::config::AppConfig;
use crate::incus::IncusClient;

#[derive(Clone)]
pub struct AppState {
    pub db: SqlitePool,
    pub config: Arc<AppConfig>,
    pub incus: Arc<RwLock<IncusClient>>,
}

impl AppState {
    /// 读取当前生效的 Incus 客户端副本（设置热更新后自动指向新客户端）。
    pub async fn incus_client(&self) -> IncusClient {
        self.incus.read().await.clone()
    }
}
