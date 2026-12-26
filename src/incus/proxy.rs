use axum::body::Body;
use axum::extract::{OriginalUri, State};
use axum::http::header::{CONTENT_TYPE, HeaderMap, HeaderName};
use axum::http::{HeaderValue, Method, StatusCode};
use axum::response::{IntoResponse, Response};
use bytes::Bytes;
use futures_util::TryStreamExt;

use crate::auth::AuthUser;
use crate::errors::{AppError, AppResult};
use crate::infra::state::AppState;

const PREFIX: &str = "/api/incus";

const FORWARD_REQUEST_HEADERS: [&str; 4] = ["accept", "content-type", "if-match", "range"];

const FORWARD_RESPONSE_HEADERS: [&str; 6] = [
    "etag",
    "content-disposition",
    "content-range",
    "accept-ranges",
    "cache-control",
    "last-modified",
];

/// 将 /api/incus/* 请求转发到 Incus 后端，透传方法、查询参数与请求体。
pub async fn proxy(
    State(state): State<AppState>,
    _user: AuthUser,
    method: Method,
    OriginalUri(uri): OriginalUri,
    headers: HeaderMap,
    body: Bytes,
) -> AppResult<Response> {
    let incus = state.incus_client().await;
    let target = upstream_url(incus.base_url(), uri.path(), uri.query())?;
    let mut request = incus.http().request(method.clone(), target);
    for name in FORWARD_REQUEST_HEADERS {
        if let Some(value) = headers.get(name).and_then(|v| v.to_str().ok()) {
            request = request.header(name, value);
        }
    }
    if method != Method::GET && method != Method::HEAD {
        request = request.body(body);
    }

    let upstream = request
        .send()
        .await
        .map_err(|err| AppError::Upstream(err.to_string()))?;
    let status = StatusCode::from_u16(upstream.status().as_u16())
        .map_err(|err| AppError::Internal(format!("invalid upstream status: {err}")))?;

    let mut response_headers = HeaderMap::new();
    for name in FORWARD_RESPONSE_HEADERS {
        if let Some(value) = upstream.headers().get(name) {
            response_headers.insert(HeaderName::from_static(name), value.clone());
        }
    }
    response_headers.insert(CONTENT_TYPE, fallback_content_type(&upstream));

    let stream = upstream
        .bytes_stream()
        .map_err(|err| std::io::Error::other(err.to_string()));
    Ok((status, response_headers, Body::from_stream(stream)).into_response())
}

fn fallback_content_type(upstream: &reqwest::Response) -> HeaderValue {
    upstream
        .headers()
        .get(CONTENT_TYPE)
        .cloned()
        .unwrap_or_else(|| HeaderValue::from_static("application/json"))
}

/// 拼接后端 URL，去掉 /api/incus 前缀并保留查询参数。
pub fn upstream_url(base: &str, path: &str, query: Option<&str>) -> AppResult<String> {
    let stripped = path
        .strip_prefix(PREFIX)
        .ok_or_else(|| AppError::Internal("proxy route prefix mismatch".into()))?;
    let suffix = if stripped.is_empty() { "/" } else { stripped };
    let suffix = if suffix.starts_with('/') {
        suffix.to_string()
    } else {
        format!("/{suffix}")
    };
    let mut url = format!("{}{}", base.trim_end_matches('/'), suffix);
    if let Some(query) = query.filter(|q| !q.is_empty()) {
        url.push('?');
        url.push_str(query);
    }
    Ok(url)
}

#[cfg(test)]
mod tests {
    use super::upstream_url;

    #[test]
    fn strips_proxy_prefix_and_keeps_query() {
        let url = upstream_url(
            "https://10.168.10.230:8443",
            "/api/incus/1.0/projects",
            Some("recursion=1"),
        )
        .expect("url");
        assert_eq!(url, "https://10.168.10.230:8443/1.0/projects?recursion=1");
    }

    #[test]
    fn handles_root_and_missing_query() {
        let url = upstream_url("https://backend/", "/api/incus", None).expect("url");
        assert_eq!(url, "https://backend/");
    }

    #[test]
    fn rejects_unknown_prefix() {
        assert!(upstream_url("https://backend", "/other/path", None).is_err());
    }
}
