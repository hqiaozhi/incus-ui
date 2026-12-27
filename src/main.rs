use std::sync::Arc;

use clap::Parser;
use incus_ui::cli::Cli;
use incus_ui::infra::state::AppState;
use incus_ui::{audit, auth, config::AppConfig, infra, logger, server, settings};
use tokio::sync::RwLock;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();
    let config = AppConfig::from_cli(Cli::parse())?;
    logger::init(&config.log_level);

    let db = infra::db::connect(&config.database_path).await?;
    auth::seed::ensure_default_admin(&db).await?;
    let jwt_secret = auth::jwt::load_signing_secret(&db).await?;
    let incus = settings::load_persisted_client(&db, &config).await?;
    let backend_label = incus
        .as_ref()
        .map(|client| client.base_url().to_string())
        .unwrap_or_else(|| "unconfigured".to_string());

    let state = AppState {
        db,
        config: Arc::new(config.clone()),
        incus: Arc::new(RwLock::new(incus)),
        jwt_secret: Arc::new(jwt_secret),
    };
    spawn_audit_cleanup(state.clone(), config.audit_retention_days);
    let app = server::build_router(state);

    let listener = tokio::net::TcpListener::bind(&config.bind_addr).await?;
    tracing::info!(
        address = %config.bind_addr,
        backend = %backend_label,
        "incus-ui server listening"
    );
    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<std::net::SocketAddr>(),
    )
    .with_graceful_shutdown(shutdown_signal())
    .await?;
    Ok(())
}

fn spawn_audit_cleanup(state: AppState, retention_days: i64) {
    tokio::spawn(async move {
        let mut interval = tokio::time::interval(std::time::Duration::from_secs(6 * 60 * 60));
        loop {
            interval.tick().await;
            match audit::repo::cleanup_expired(&state.db, retention_days).await {
                Ok(removed) if removed > 0 => {
                    tracing::info!(removed, retention_days, "expired audit logs purged");
                }
                Ok(_) => {}
                Err(err) => {
                    tracing::warn!(error = %err, "failed to purge expired audit logs");
                }
            }
        }
    });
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
