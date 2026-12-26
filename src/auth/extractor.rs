use axum::extract::FromRequestParts;
use axum::http::request::Parts;

use crate::errors::AppError;
use crate::infra::state::AppState;
use crate::shared::http::{SESSION_COOKIE, extract_cookie};

use super::model::{Role, User};
use super::session::user_by_token;

/// 已登录用户提取器：从会话 Cookie 解析用户，失败返回 401。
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

impl FromRequestParts<AppState> for AuthUser {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let token = extract_cookie(&parts.headers, SESSION_COOKIE)
            .map(str::to_owned)
            .ok_or(AppError::Unauthorized)?;
        let user = user_by_token(&state.db, &token)
            .await?
            .ok_or(AppError::Unauthorized)?;
        Ok(Self(user))
    }
}
