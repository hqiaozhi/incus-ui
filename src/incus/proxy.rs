use axum::body::Body;
use axum::extract::{OriginalUri, State};
use axum::http::header::{CONTENT_TYPE, HeaderMap, HeaderName};
use axum::http::{HeaderValue, Method, StatusCode};
use axum::response::{IntoResponse, Response};
use futures_util::TryStreamExt;

use crate::auth::AuthUser;
use crate::errors::{AppError, AppResult};
use crate::infra::state::AppState;

const PREFIX: &str = "/api/incus";

const FORWARD_RESPONSE_HEADERS: [&str; 6] = [
    "etag",
    "content-disposition",
    "content-range",
    "accept-ranges",
    "cache-control",
    "last-modified",
];

/// 请求头白名单：基础头 + Incus 自定义上传头（X-Incus-* / 兼容旧版 X-LXD-*）。
fn should_forward_request_header(name: &HeaderName) -> bool {
    matches!(
        name.as_str(),
        "accept" | "content-type" | "content-length" | "if-match" | "range"
    ) || is_incus_header(name)
}

/// 响应头白名单：缓存/范围相关头 + Incus 文件元数据头（类型、权限、所有者、修改时间等）。
fn should_forward_response_header(name: &HeaderName) -> bool {
    FORWARD_RESPONSE_HEADERS.contains(&name.as_str()) || is_incus_header(name)
}

fn is_incus_header(name: &HeaderName) -> bool {
    name.as_str().starts_with("x-incus-") || name.as_str().starts_with("x-lxd-")
}

/// 将 /api/incus/* 请求流式转发到 Incus 后端，透传方法、查询参数与请求体。
///
/// 请求体以数据流方式透传，支持大文件镜像导入与 ISO 上传；响应同样流式返回。
pub async fn proxy(
    State(state): State<AppState>,
    user: AuthUser,
    method: Method,
    OriginalUri(uri): OriginalUri,
    headers: HeaderMap,
    body: Body,
) -> AppResult<Response> {
    if requires_admin(&method, uri.path()) {
        user.require_admin()?;
    }
    let incus = state.require_incus_client().await?;
    let target = upstream_url(incus.base_url(), uri.path(), uri.query())?;
    let mut request = incus.http().request(method.clone(), target);
    for (name, value) in headers.iter() {
        if should_forward_request_header(name)
            && let Ok(text) = value.to_str()
        {
            request = request.header(name.as_str(), text);
        }
    }
    if method != Method::GET && method != Method::HEAD {
        let stream = body.into_data_stream().map_err(std::io::Error::other);
        request = request.body(reqwest::Body::wrap_stream(stream));
    }

    let upstream = request
        .send()
        .await
        .map_err(|err| AppError::Upstream(err.to_string()))?;
    let status = StatusCode::from_u16(upstream.status().as_u16())
        .map_err(|err| AppError::Internal(format!("invalid upstream status: {err}")))?;

    let mut response_headers = HeaderMap::new();
    for (name, value) in upstream.headers() {
        if should_forward_response_header(name) {
            response_headers.insert(name.clone(), value.clone());
        }
    }
    response_headers.insert(CONTENT_TYPE, fallback_content_type(&upstream));

    let stream = upstream
        .bytes_stream()
        .map_err(|err| std::io::Error::other(err.to_string()));
    Ok((status, response_headers, Body::from_stream(stream)).into_response())
}

/// 服务器配置（`/1.0`）的写操作仅管理员可执行。
fn requires_admin(method: &Method, path: &str) -> bool {
    if matches!(*method, Method::GET | Method::HEAD | Method::OPTIONS) {
        return false;
    }
    let stripped = path
        .strip_prefix(PREFIX)
        .unwrap_or(path)
        .trim_end_matches('/');
    stripped == "/1.0"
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
    use axum::http::HeaderName;

    use axum::http::Method;

    use super::{
        requires_admin, should_forward_request_header, should_forward_response_header, upstream_url,
    };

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

    #[test]
    fn forwards_incus_upload_headers_but_not_cookies() {
        assert!(should_forward_request_header(&HeaderName::from_static(
            "x-incus-public"
        )));
        assert!(should_forward_request_header(&HeaderName::from_static(
            "x-lxd-name"
        )));
        assert!(should_forward_request_header(&HeaderName::from_static(
            "content-length"
        )));
        assert!(!should_forward_request_header(&HeaderName::from_static(
            "cookie"
        )));
        assert!(!should_forward_request_header(&HeaderName::from_static(
            "authorization"
        )));
    }

    #[test]
    fn forwards_incus_file_metadata_response_headers() {
        for name in [
            "x-incus-type",
            "x-incus-target",
            "x-incus-uid",
            "x-incus-gid",
            "x-incus-mode",
            "x-incus-modified",
            "x-lxd-type",
            "content-disposition",
        ] {
            assert!(should_forward_response_header(&HeaderName::from_static(
                name
            )));
        }
        assert!(!should_forward_response_header(&HeaderName::from_static(
            "set-cookie"
        )));
        assert!(!should_forward_response_header(&HeaderName::from_static(
            "authorization"
        )));
    }

    #[test]
    fn server_config_writes_require_admin() {
        assert!(requires_admin(&Method::PUT, "/api/incus/1.0"));
        assert!(requires_admin(&Method::PATCH, "/api/incus/1.0/"));
        assert!(!requires_admin(&Method::GET, "/api/incus/1.0"));
        assert!(!requires_admin(
            &Method::PUT,
            "/api/incus/1.0/instances/demo"
        ));
    }
}
