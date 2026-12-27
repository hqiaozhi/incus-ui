use axum::Json;
use axum::Router;
use axum::http::StatusCode;
use axum::routing::{any, get, post, put};
use serde_json::{Value, json};
use tower_http::services::{ServeDir, ServeFile};
use tower_http::trace::TraceLayer;

use crate::audit::routes as audit_routes;
use crate::auth::routes as auth_routes;
use crate::incus::{proxy, ws_proxy};
use crate::infra::state::AppState;
use crate::registries::routes as registry_routes;
use crate::server::assets;
use crate::settings::routes as settings_routes;
use crate::system::routes as system_routes;
use crate::users::routes as user_routes;

pub fn build_router(state: AppState) -> Router {
    let api = Router::new()
        .route("/health", get(health))
        .route("/auth/captcha", get(auth_routes::captcha))
        .route("/auth/captcha/verify", post(auth_routes::captcha_verify))
        .route("/auth/login", post(auth_routes::login))
        .route("/auth/refresh", post(auth_routes::refresh))
        .route("/auth/logout", post(auth_routes::logout))
        .route("/auth/me", get(auth_routes::me))
        .route("/auth/change-password", post(auth_routes::change_password))
        .route(
            "/users",
            get(user_routes::list_users).post(user_routes::create_user),
        )
        .route(
            "/users/{id}",
            put(user_routes::update_user).delete(user_routes::delete_user),
        )
        .route("/system/info", get(system_routes::info))
        .route(
            "/settings/backends",
            get(settings_routes::list_backends).post(settings_routes::create_backend),
        )
        .route(
            "/settings/backends/{id}",
            put(settings_routes::update_backend).delete(settings_routes::delete_backend),
        )
        .route(
            "/settings/backends/{id}/activate",
            post(settings_routes::activate_backend),
        )
        .route(
            "/settings/backends/{id}/test",
            post(settings_routes::test_backend),
        )
        .route(
            "/settings/backends/{id}/certificates",
            get(settings_routes::get_backend_certificates),
        )
        .route(
            "/settings/images",
            get(settings_routes::get_image_settings).put(settings_routes::update_image_settings),
        )
        .route(
            "/settings/security",
            get(settings_routes::get_security_settings)
                .put(settings_routes::update_security_settings),
        )
        .route("/audit-logs", get(audit_routes::list_logs))
        .route("/audit-logs/export", get(audit_routes::export_logs))
        .route(
            "/image-registries",
            get(registry_routes::list_registries).post(registry_routes::create_registry),
        )
        .route(
            "/image-registries/{name}",
            put(registry_routes::update_registry).delete(registry_routes::delete_registry),
        )
        .route(
            "/image-registries/{name}/images",
            get(registry_routes::search_registry_images),
        )
        .route("/incus/{*path}", any(proxy::proxy))
        .route("/incus-ws/{*path}", any(ws_proxy::proxy))
        .fallback(api_not_found)
        .with_state(state.clone());

    let app = Router::new().nest("/api", api);
    let app = match &state.config.web_dir {
        Some(dir) => {
            let index_file = dir.join("index.html");
            app.fallback_service(ServeDir::new(dir).fallback(ServeFile::new(index_file)))
        }
        None => app.fallback(assets::serve_embedded),
    };
    app.layer(axum::middleware::from_fn_with_state(
        state,
        crate::audit::audit_middleware,
    ))
    .layer(TraceLayer::new_for_http())
}

async fn health() -> Json<Value> {
    Json(json!({ "status": "ok" }))
}

async fn api_not_found() -> (StatusCode, Json<Value>) {
    (StatusCode::NOT_FOUND, Json(json!({ "error": "not found" })))
}
