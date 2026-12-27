use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Instant;

use axum::extract::ws::{
    CloseFrame as ServerCloseFrame, Message as ServerMessage, WebSocket, WebSocketUpgrade,
};
use axum::extract::{ConnectInfo, OriginalUri, State};
use axum::http::HeaderMap;
use axum::response::Response;
use futures_util::{SinkExt, StreamExt};
use tokio_tungstenite::Connector;
use tokio_tungstenite::tungstenite::Message as UpstreamMessage;
use tokio_tungstenite::tungstenite::protocol::CloseFrame as UpstreamCloseFrame;
use tokio_tungstenite::tungstenite::protocol::frame::coding::CloseCode;

use crate::audit::describe::describe_terminal_resource;
use crate::audit::{AuditActor, AuditEvent, header_user_agent, record};
use crate::auth::AuthUser;
use crate::errors::{AppError, AppResult};
use crate::infra::state::AppState;

const WS_PREFIX: &str = "/api/incus-ws";

/// 将 /api/incus-ws/* 的 WebSocket 连接代理到 Incus 后端（用于实例终端与控制台）。
pub async fn proxy(
    State(state): State<AppState>,
    user: AuthUser,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    ws: WebSocketUpgrade,
    OriginalUri(uri): OriginalUri,
) -> AppResult<Response> {
    let started = Instant::now();
    let path = uri.path().to_string();
    let query = uri.query().unwrap_or_default().to_string();
    let resource = describe_terminal_resource(&path);
    let actor = AuditActor::from_user(&user.0, peer.ip().to_string(), header_user_agent(&headers));

    let incus = match state.require_incus_client().await {
        Ok(client) => client,
        Err(err) => {
            record_terminal_event(
                &state,
                &actor,
                "terminal.open",
                &resource,
                &path,
                &query,
                err.status().as_u16(),
                false,
                &err.to_string(),
                started,
            )
            .await;
            return Err(err);
        }
    };
    let target = match ws_upstream_url(incus.base_url(), uri.path(), uri.query()) {
        Ok(target) => target,
        Err(err) => {
            record_terminal_event(
                &state,
                &actor,
                "terminal.open",
                &resource,
                &path,
                &query,
                err.status().as_u16(),
                false,
                &err.to_string(),
                started,
            )
            .await;
            return Err(err);
        }
    };
    record_terminal_event(
        &state,
        &actor,
        "terminal.open",
        &resource,
        &path,
        &query,
        101,
        true,
        "",
        started,
    )
    .await;

    let tls_config = incus.ws_tls_config().clone();
    let close_state = state.clone();
    let close_actor = actor;
    let close_resource = resource;
    let close_query = query;
    Ok(ws.on_upgrade(move |socket| async move {
        let bridge_result = bridge(socket, target, tls_config).await;
        let (status, success, error) = match &bridge_result {
            Ok(()) => (200, true, String::new()),
            Err(err) => {
                tracing::warn!(error = %err, "websocket proxy closed with error");
                (500, false, err.clone())
            }
        };
        record_terminal_event(
            &close_state,
            &close_actor,
            "terminal.close",
            &close_resource,
            &path,
            &close_query,
            status,
            success,
            &error,
            started,
        )
        .await;
    }))
}

#[allow(clippy::too_many_arguments)]
async fn record_terminal_event(
    state: &AppState,
    actor: &AuditActor,
    action: &str,
    resource: &str,
    path: &str,
    query: &str,
    status_code: u16,
    success: bool,
    error: &str,
    started: Instant,
) {
    let event = AuditEvent::new(actor.clone(), "terminal", action, "GET", path)
        .resource(resource)
        .query_string(query)
        .outcome(status_code, success, error)
        .duration_ms(started.elapsed().as_millis().try_into().unwrap_or(u64::MAX));
    record(&state.db, &event).await;
}

/// 将浏览器侧 WebSocket 与后端 WebSocket 双向透传。
async fn bridge(
    socket: WebSocket,
    target: String,
    tls_config: rustls::ClientConfig,
) -> Result<(), String> {
    let request = tokio_tungstenite::tungstenite::client::IntoClientRequest::into_client_request(
        target.as_str(),
    )
    .map_err(|err| format!("build websocket request: {err}"))?;
    let connector = Connector::Rustls(Arc::new(tls_config));
    let (upstream, _response) =
        tokio_tungstenite::connect_async_tls_with_config(request, None, true, Some(connector))
            .await
            .map_err(|err| format!("connect upstream websocket: {err}"))?;

    let (mut upstream_sink, mut upstream_stream) = upstream.split();
    let (mut client_sink, mut client_stream) = socket.split();

    loop {
        tokio::select! {
            incoming = client_stream.next() => match incoming {
                Some(Ok(message)) => {
                    let closing = matches!(message, ServerMessage::Close(_));
                    if let Some(outgoing) = client_to_upstream(message) {
                        upstream_sink
                            .send(outgoing)
                            .await
                            .map_err(|err| format!("forward to upstream: {err}"))?;
                    }
                    if closing {
                        break;
                    }
                }
                Some(Err(err)) => return Err(format!("read client websocket: {err}")),
                None => break,
            },
            incoming = upstream_stream.next() => match incoming {
                Some(Ok(message)) => {
                    let closing = matches!(message, UpstreamMessage::Close(_));
                    if let Some(outgoing) = upstream_to_client(message) {
                        client_sink
                            .send(outgoing)
                            .await
                            .map_err(|err| format!("forward to client: {err}"))?;
                    }
                    if closing {
                        break;
                    }
                }
                Some(Err(err)) => return Err(format!("read upstream websocket: {err}")),
                None => break,
            },
        }
    }

    Ok(())
}

fn client_to_upstream(message: ServerMessage) -> Option<UpstreamMessage> {
    match message {
        ServerMessage::Text(text) => Some(UpstreamMessage::Text(text.to_string().into())),
        ServerMessage::Binary(bytes) => Some(UpstreamMessage::Binary(bytes)),
        ServerMessage::Ping(bytes) => Some(UpstreamMessage::Ping(bytes)),
        ServerMessage::Pong(bytes) => Some(UpstreamMessage::Pong(bytes)),
        ServerMessage::Close(frame) => Some(UpstreamMessage::Close(frame.map(|frame| {
            UpstreamCloseFrame {
                code: CloseCode::from(frame.code),
                reason: frame.reason.as_str().into(),
            }
        }))),
    }
}

fn upstream_to_client(message: UpstreamMessage) -> Option<ServerMessage> {
    match message {
        UpstreamMessage::Text(text) => Some(ServerMessage::Text(text.to_string().into())),
        UpstreamMessage::Binary(bytes) => Some(ServerMessage::Binary(bytes)),
        UpstreamMessage::Ping(bytes) => Some(ServerMessage::Ping(bytes)),
        UpstreamMessage::Pong(bytes) => Some(ServerMessage::Pong(bytes)),
        UpstreamMessage::Close(frame) => {
            Some(ServerMessage::Close(frame.map(|frame| ServerCloseFrame {
                code: frame.code.into(),
                reason: frame.reason.as_str().into(),
            })))
        }
        // 不会从读端得到原始 Frame，忽略即可
        UpstreamMessage::Frame(_) => None,
    }
}

/// 拼接 WebSocket 后端地址：去掉 /api/incus-ws 前缀，http(s) 转为 ws(s)，保留查询参数。
fn ws_upstream_url(base: &str, path: &str, query: Option<&str>) -> AppResult<String> {
    let stripped = path
        .strip_prefix(WS_PREFIX)
        .ok_or_else(|| AppError::Internal("websocket proxy route prefix mismatch".into()))?;
    let suffix = if stripped.is_empty() { "/" } else { stripped };
    let suffix = if suffix.starts_with('/') {
        suffix.to_string()
    } else {
        format!("/{suffix}")
    };
    let trimmed = base.trim_end_matches('/');
    let ws_base = if let Some(rest) = trimmed.strip_prefix("https://") {
        format!("wss://{rest}")
    } else if let Some(rest) = trimmed.strip_prefix("http://") {
        format!("ws://{rest}")
    } else {
        return Err(AppError::Internal(format!(
            "unsupported backend scheme for websocket: {trimmed}"
        )));
    };
    let mut url = format!("{ws_base}{suffix}");
    if let Some(query) = query.filter(|q| !q.is_empty()) {
        url.push('?');
        url.push_str(query);
    }
    Ok(url)
}

#[cfg(test)]
mod tests {
    use super::ws_upstream_url;

    #[test]
    fn converts_https_backend_to_wss_and_keeps_query() {
        let url = ws_upstream_url(
            "https://10.168.10.230:8443/",
            "/api/incus-ws/1.0/operations/abc/websocket",
            Some("secret=xyz"),
        )
        .expect("url");
        assert_eq!(
            url,
            "wss://10.168.10.230:8443/1.0/operations/abc/websocket?secret=xyz"
        );
    }

    #[test]
    fn converts_http_backend_to_ws() {
        let url = ws_upstream_url(
            "http://backend:8443",
            "/api/incus-ws/1.0/instances/demo/console",
            None,
        )
        .expect("url");
        assert_eq!(url, "ws://backend:8443/1.0/instances/demo/console");
    }

    #[test]
    fn rejects_unknown_prefix_or_scheme() {
        assert!(ws_upstream_url("https://backend", "/other", None).is_err());
        assert!(ws_upstream_url("ftp://backend", "/api/incus-ws/x", None).is_err());
    }
}
