use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use chrono::Utc;
use hmac::{Hmac, Mac};
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::Sha256;
use sqlx::SqlitePool;

use crate::errors::{AppError, AppResult};
use crate::settings::repo as settings_repo;

use super::model::Role;

const JWT_ISSUER: &str = "incus-ui";
const JWT_HEADER: &str = r#"{"alg":"HS256","typ":"JWT"}"#;
const SECRET_KEY: &str = "jwt_signing_secret";
const MIN_SECRET_BYTES: usize = 32;

type HmacSha256 = Hmac<Sha256>;

pub const ACCESS_TOKEN_TYPE: &str = "access";
pub const REFRESH_TOKEN_TYPE: &str = "refresh";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Claims {
    pub iss: String,
    pub sub: i64,
    pub username: String,
    pub role: Role,
    pub typ: String,
    pub jti: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sid: Option<String>,
    pub iat: i64,
    pub exp: i64,
}

pub fn new_jti() -> String {
    let mut bytes = [0u8; 16];
    rand::rngs::OsRng.fill_bytes(&mut bytes);
    hex::encode(bytes)
}

pub fn now_timestamp() -> i64 {
    Utc::now().timestamp()
}

pub fn sign(secret: &[u8], claims: &Claims) -> AppResult<String> {
    let header = URL_SAFE_NO_PAD.encode(JWT_HEADER);
    let payload_bytes = serde_json::to_vec(claims)
        .map_err(|err| AppError::Internal(format!("failed to encode jwt payload: {err}")))?;
    let payload = URL_SAFE_NO_PAD.encode(payload_bytes);
    let signing_input = format!("{header}.{payload}");
    let mut mac = HmacSha256::new_from_slice(secret)
        .map_err(|err| AppError::Internal(format!("invalid jwt signing key: {err}")))?;
    mac.update(signing_input.as_bytes());
    let signature = URL_SAFE_NO_PAD.encode(mac.finalize().into_bytes());
    Ok(format!("{signing_input}.{signature}"))
}

/// 校验 JWT 签名、签发方与类型，并解码声明；过期校验由调用方决定。
pub fn decode(secret: &[u8], token: &str) -> Option<Claims> {
    let mut parts = token.split('.');
    let header_b64 = parts.next()?;
    let payload_b64 = parts.next()?;
    let signature_b64 = parts.next()?;
    if parts.next().is_some() {
        return None;
    }

    let header_value: serde_json::Value =
        serde_json::from_slice(&URL_SAFE_NO_PAD.decode(header_b64).ok()?).ok()?;
    if header_value.get("alg").and_then(|value| value.as_str()) != Some("HS256")
        || header_value.get("typ").and_then(|value| value.as_str()) != Some("JWT")
    {
        return None;
    }

    let signing_input = format!("{header_b64}.{payload_b64}");
    let signature = URL_SAFE_NO_PAD.decode(signature_b64).ok()?;
    let mut mac = HmacSha256::new_from_slice(secret).ok()?;
    mac.update(signing_input.as_bytes());
    mac.verify_slice(&signature).ok()?;

    let payload_bytes = URL_SAFE_NO_PAD.decode(payload_b64).ok()?;
    let claims: Claims = serde_json::from_slice(&payload_bytes).ok()?;
    if claims.iss != JWT_ISSUER {
        return None;
    }
    Some(claims)
}

/// 校验签名、类型与有效期。
pub fn verify(secret: &[u8], token: &str, expected_type: &str) -> Option<Claims> {
    let claims = decode(secret, token)?;
    if claims.typ != expected_type || claims.exp <= now_timestamp() {
        return None;
    }
    Some(claims)
}

pub fn access_claims(
    user_id: i64,
    username: &str,
    role: Role,
    session_hash: &str,
    issued_at: i64,
    expires_at: i64,
) -> Claims {
    Claims {
        iss: JWT_ISSUER.to_string(),
        sub: user_id,
        username: username.to_string(),
        role,
        typ: ACCESS_TOKEN_TYPE.to_string(),
        jti: new_jti(),
        sid: Some(session_hash.to_string()),
        iat: issued_at,
        exp: expires_at,
    }
}

pub fn refresh_claims(
    user_id: i64,
    username: &str,
    role: Role,
    issued_at: i64,
    expires_at: i64,
) -> Claims {
    Claims {
        iss: JWT_ISSUER.to_string(),
        sub: user_id,
        username: username.to_string(),
        role,
        typ: REFRESH_TOKEN_TYPE.to_string(),
        jti: new_jti(),
        sid: None,
        iat: issued_at,
        exp: expires_at,
    }
}

/// 读取 JWT 签名密钥：优先环境变量，其次数据库持久化随机密钥。
pub async fn load_signing_secret(pool: &SqlitePool) -> AppResult<Vec<u8>> {
    if let Ok(raw) = std::env::var("INCUS_UI_JWT_SECRET") {
        let trimmed = raw.trim();
        if trimmed.len() >= MIN_SECRET_BYTES {
            return Ok(trimmed.as_bytes().to_vec());
        }
    }
    if let Some(stored) = settings_repo::get(pool, SECRET_KEY).await? {
        if let Ok(bytes) = hex::decode(stored.trim()) {
            if bytes.len() >= MIN_SECRET_BYTES {
                return Ok(bytes);
            }
        }
    }
    let mut bytes = vec![0u8; MIN_SECRET_BYTES];
    rand::rngs::OsRng.fill_bytes(&mut bytes);
    settings_repo::upsert(pool, SECRET_KEY, &hex::encode(&bytes)).await?;
    Ok(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    const SECRET: &[u8] = b"0123456789abcdef0123456789abcdef";

    fn sample_claims(expires_at: i64) -> Claims {
        Claims {
            iss: JWT_ISSUER.into(),
            sub: 7,
            username: "alice".into(),
            role: Role::User,
            typ: ACCESS_TOKEN_TYPE.into(),
            jti: "jti-1".into(),
            sid: Some("session-hash".into()),
            iat: 100,
            exp: expires_at,
        }
    }

    #[test]
    fn signs_and_verifies_token() {
        let expires_at = now_timestamp() + 60;
        let token = sign(SECRET, &sample_claims(expires_at)).expect("sign");
        let claims = verify(SECRET, &token, ACCESS_TOKEN_TYPE).expect("verify");
        assert_eq!(claims.sub, 7);
        assert_eq!(claims.username, "alice");
        assert_eq!(claims.sid.as_deref(), Some("session-hash"));
        assert!(verify(SECRET, &token, REFRESH_TOKEN_TYPE).is_none());
    }

    #[test]
    fn rejects_tampered_expired_or_wrong_type_tokens() {
        let token = sign(SECRET, &sample_claims(now_timestamp() + 60)).expect("sign");
        let tampered = format!("{token}x");
        assert!(verify(SECRET, &tampered, ACCESS_TOKEN_TYPE).is_none());

        let expired = sign(SECRET, &sample_claims(now_timestamp() - 1)).expect("sign");
        assert!(verify(SECRET, &expired, ACCESS_TOKEN_TYPE).is_none());

        let mut wrong_issuer = sample_claims(now_timestamp() + 60);
        wrong_issuer.iss = "other".into();
        let token = sign(SECRET, &wrong_issuer).expect("sign");
        assert!(verify(SECRET, &token, ACCESS_TOKEN_TYPE).is_none());
    }
}
