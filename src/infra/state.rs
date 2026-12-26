use std::sync::Arc;

use sqlx::SqlitePool;

use crate::config::AppConfig;
use crate::incus::IncusClient;

#[derive(Clone)]
pub struct AppState {
    pub db: SqlitePool,
    pub config: Arc<AppConfig>,
    pub incus: IncusClient,
}
