use std::net::SocketAddr;
use std::time::Instant;

use axum::extract::{ConnectInfo, Request, State};
use axum::http::Method;
use axum::http::header::HeaderMap;
use axum::middleware::Next;
use axum::response::Response;

use crate::auth::session;
use crate::infra::state::AppState;
use crate::shared::http::{SESSION_COOKIE, extract_cookie};

use super::describe::describe_request;
use super::model::{AuditActor, AuditEvent, header_user_agent};
use super::repo;

/// 统一记录所有非认证类 /api 写操作（含经代理转发的 Incus 变更）。
pub async fn audit_middleware(State(state): State<AppState>, req: Request, next: Next) -> Response {
    let method = req.method().clone();
    let path = req.uri().path().to_string();
    let query = req.uri().query().map(str::to_string);
    if !should_audit(&method, &path) {
        return next.run(req).await;
    }

    let ip = req
        .extensions()
        .get::<ConnectInfo<SocketAddr>>()
        .map(|ConnectInfo(addr)| addr.ip().to_string())
        .unwrap_or_default();
    let user_agent = header_user_agent(req.headers());
    let actor = resolve_actor(&state, req.headers(), ip, user_agent).await;
    let description = describe_request(&method, &path, query.as_deref());
    let started = Instant::now();

    let response = next.run(req).await;
    let status = response.status();
    let success = status.is_success();
    let event = AuditEvent::new(
        actor,
        description.module,
        description.action,
        method.as_str(),
        &path,
    )
    .resource(description.resource)
    .project(description.project)
    .query_string(query.unwrap_or_default())
    .outcome(
        status.as_u16(),
        success,
        if success {
            String::new()
        } else {
            format!("HTTP {}", status.as_u16())
        },
    )
    .duration_ms(elapsed_ms(started));
    repo::record(&state.db, &event).await;
    response
}

fn should_audit(method: &Method, path: &str) -> bool {
    matches!(
        *method,
        Method::POST | Method::PUT | Method::PATCH | Method::DELETE
    ) && path.starts_with("/api/")
        && !path.starts_with("/api/auth")
        && path != "/api/health"
}

async fn resolve_actor(
    state: &AppState,
    headers: &HeaderMap,
    ip: String,
    user_agent: String,
) -> AuditActor {
    let user = match extract_cookie(headers, SESSION_COOKIE) {
        Some(token) => session::user_by_token(&state.db, token)
            .await
            .ok()
            .flatten(),
        None => None,
    };
    match user {
        Some(user) => AuditActor::from_user(&user, ip, user_agent),
        None => AuditActor::anonymous(ip, user_agent),
    }
}

fn elapsed_ms(started: Instant) -> u64 {
    started.elapsed().as_millis().try_into().unwrap_or(u64::MAX)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn audits_only_mutating_non_auth_api_requests() {
        assert!(should_audit(
            &Method::POST,
            "/api/incus/1.0/instances/demo/state"
        ));
        assert!(should_audit(&Method::DELETE, "/api/users/2"));
        assert!(!should_audit(&Method::GET, "/api/incus/1.0/instances"));
        assert!(!should_audit(&Method::POST, "/api/auth/login"));
        assert!(!should_audit(&Method::POST, "/login"));
    }
}
