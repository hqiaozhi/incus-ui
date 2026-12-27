use axum::body::Body;
use axum::http::{HeaderValue, Method, StatusCode, Uri, header};
use axum::response::{IntoResponse, Response};
use mime_guess::from_path;
use rust_embed::RustEmbed;

// 引用构建脚本计算的前端资源哈希，确保前端重新构建后触发内嵌资源重新编译。
const _: &str = env!("INCUS_UI_WEB_DIST_HASH");

/// 编译时嵌入 `web/dist` 的前端静态资源。
#[derive(RustEmbed)]
#[folder = "web/dist"]
struct WebAssets;

/// 使用内嵌前端资源响应请求；未命中的前端路由回退到 `index.html`。
pub async fn serve_embedded(method: Method, uri: Uri) -> Response {
    if method != Method::GET && method != Method::HEAD {
        return (
            StatusCode::METHOD_NOT_ALLOWED,
            [(header::ALLOW, HeaderValue::from_static("GET, HEAD"))],
            "method not allowed",
        )
            .into_response();
    }

    let path = uri.path().trim_start_matches('/');
    let path = if path.is_empty() { "index.html" } else { path };

    let (file_path, data) = match WebAssets::get(path) {
        Some(file) => (path.to_string(), file.data.into_owned()),
        None => {
            // 静态资源缺失时返回 404，其余路径按单页应用路由回退到入口页。
            if path.starts_with("assets/")
                || path.rsplit('/').next().is_some_and(|s| s.contains('.'))
            {
                return (StatusCode::NOT_FOUND, "not found").into_response();
            }
            match WebAssets::get("index.html") {
                Some(index) => ("index.html".to_string(), index.data.into_owned()),
                None => return (StatusCode::NOT_FOUND, "index.html not found").into_response(),
            }
        }
    };

    let mime = from_path(&file_path).first_or_octet_stream();
    let mut response = Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, mime.as_ref())
        .header(header::CONTENT_LENGTH, data.len())
        .header("x-content-type-options", "nosniff");
    response = if file_path == "index.html" {
        response.header(header::CACHE_CONTROL, "no-cache")
    } else if file_path.starts_with("assets/") {
        response.header(header::CACHE_CONTROL, "public, max-age=31536000, immutable")
    } else {
        response.header(header::CACHE_CONTROL, "public, max-age=3600")
    };

    let body = if method == Method::HEAD {
        Body::empty()
    } else {
        Body::from(data)
    };
    response.body(body).unwrap_or_else(|_| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            "failed to build response",
        )
            .into_response()
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn embeds_index_html() {
        assert!(WebAssets::get("index.html").is_some());
    }
}
