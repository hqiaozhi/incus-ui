use axum::http::HeaderMap;
use axum::http::header::COOKIE;

pub const ACCESS_COOKIE: &str = "incus_ui_access";
pub const REFRESH_COOKIE: &str = "incus_ui_refresh";
pub const LEGACY_SESSION_COOKIE: &str = "incus_ui_session";
const REFRESH_COOKIE_PATH: &str = "/api/auth";

/// 从请求头中读取指定 Cookie 的值。
pub fn extract_cookie<'a>(headers: &'a HeaderMap, name: &str) -> Option<&'a str> {
    headers
        .get_all(COOKIE)
        .iter()
        .filter_map(|value| value.to_str().ok())
        .flat_map(|value| value.split(';'))
        .find_map(|part| {
            let (key, value) = part.trim().split_once('=')?;
            (key == name).then_some(value)
        })
}

fn cookie_value(name: &str, value: &str, max_age_secs: i64, path: &str, secure: bool) -> String {
    let mut cookie =
        format!("{name}={value}; Path={path}; HttpOnly; SameSite=Lax; Max-Age={max_age_secs}");
    if secure {
        cookie.push_str("; Secure");
    }
    cookie
}

pub fn access_cookie(token: &str, max_age_secs: i64, secure: bool) -> String {
    cookie_value(ACCESS_COOKIE, token, max_age_secs, "/", secure)
}

pub fn refresh_cookie(token: &str, max_age_secs: i64, secure: bool) -> String {
    cookie_value(
        REFRESH_COOKIE,
        token,
        max_age_secs,
        REFRESH_COOKIE_PATH,
        secure,
    )
}

pub fn clear_access_cookie(secure: bool) -> String {
    cookie_value(ACCESS_COOKIE, "", 0, "/", secure)
}

pub fn clear_refresh_cookie(secure: bool) -> String {
    cookie_value(REFRESH_COOKIE, "", 0, REFRESH_COOKIE_PATH, secure)
}

pub fn clear_legacy_session_cookie(secure: bool) -> String {
    cookie_value(LEGACY_SESSION_COOKIE, "", 0, "/", secure)
}

pub fn clear_all_auth_cookies(secure: bool) -> Vec<String> {
    vec![
        clear_access_cookie(secure),
        clear_refresh_cookie(secure),
        clear_legacy_session_cookie(secure),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::HeaderValue;

    #[test]
    fn extracts_named_cookie() {
        let mut headers = HeaderMap::new();
        headers.insert(
            COOKIE,
            HeaderValue::from_static("a=1; incus_ui_access=abc; b=2"),
        );
        assert_eq!(extract_cookie(&headers, ACCESS_COOKIE), Some("abc"));
        assert_eq!(extract_cookie(&headers, "missing"), None);
    }

    #[test]
    fn cookies_have_security_attributes_and_scoped_paths() {
        let value = access_cookie("tok", 900, true);
        assert!(value.contains("HttpOnly"));
        assert!(value.contains("SameSite=Lax"));
        assert!(value.contains("Secure"));
        assert!(value.contains("Path=/"));

        let refresh = refresh_cookie("refresh", 3600, false);
        assert!(refresh.contains("Path=/api/auth"));
        assert!(clear_refresh_cookie(false).contains("Max-Age=0"));
        assert_eq!(clear_all_auth_cookies(false).len(), 3);
    }
}
