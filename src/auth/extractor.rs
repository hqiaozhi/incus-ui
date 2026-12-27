use axum::extract::FromRequestParts;
use axum::http::HeaderMap;
use axum::http::request::Parts;

use crate::errors::{AppError, AppResult};
use crate::infra::state::AppState;
use crate::shared::http::{ACCESS_COOKIE, extract_cookie};

use super::model::{Role, User};
use super::session::user_by_access_token;

/// 已登录用户提取器：校验访问令牌 JWT 及对应会话，失败返回 401。
pub struct AuthUser(pub User);

impl AuthUser {
    pub fn id(&self) -> i64 {
        self.0.id
    }

    pub fn require_admin(&self) -> Result<(), AppError> {
        if matches!(self.0.role, Role::Admin) {
            Ok(())
        } else {
            Err(AppError::Forbidden)
        }
    }
}

pub async fn user_from_headers(state: &AppState, headers: &HeaderMap) -> AppResult<Option<User>> {
    let Some(token) = extract_cookie(headers, ACCESS_COOKIE) else {
        return Ok(None);
    };
    user_by_access_token(&state.db, state.jwt_secret.as_slice(), token).await
}

impl FromRequestParts<AppState> for AuthUser {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let user = user_from_headers(state, &parts.headers)
            .await?
            .ok_or(AppError::Unauthorized)?;
        Ok(Self(user))
    }
}
