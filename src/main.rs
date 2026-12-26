use std::sync::Arc;

use incus_ui::incus::IncusClient;
use incus_ui::infra::state::AppState;
use incus_ui::{auth, config::AppConfig, infra, logger, server, settings};
use tokio::sync::RwLock;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();
    let mut config = AppConfig::from_env()?;
    logger::init(&config.log_level);

    let db = infra::db::connect(&config.database_path).await?;
    auth::seed::ensure_default_admin(&db).await?;
    settings::apply_overrides(&mut config, &db).await?;
    let incus = IncusClient::new(&config)?;

    let state = AppState {
        db,
        config: Arc::new(config.clone()),
        incus: Arc::new(RwLock::new(incus)),
    };
    let app = server::build_router(state);

    let listener = tokio::net::TcpListener::bind(&config.bind_addr).await?;
    tracing::info!(
        address = %config.bind_addr,
        backend = %config.incus_backend_url,
        "incus-ui server listening"
    );
    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await?;
    Ok(())
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };

    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut signal) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            signal.recv().await;
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
    tracing::info!("shutdown signal received");
}
