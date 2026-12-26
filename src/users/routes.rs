use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use serde_json::{Value, json};

use crate::auth::model::{CreateUserRequest, Role, UpdateUserRequest, User};
use crate::auth::{AuthUser, password, repo, session};
use crate::errors::{AppError, AppResult};
use crate::infra::state::AppState;

const MIN_USERNAME_LEN: usize = 3;
const MAX_USERNAME_LEN: usize = 32;
const MAX_DISPLAY_NAME_LEN: usize = 64;

pub async fn list_users(State(state): State<AppState>, auth: AuthUser) -> AppResult<Json<Value>> {
    auth.require_admin()?;
    let users = repo::list_users(&state.db).await?;
    Ok(Json(json!({ "users": users })))
}

pub async fn create_user(
    State(state): State<AppState>,
    auth: AuthUser,
    Json(payload): Json<CreateUserRequest>,
) -> AppResult<(StatusCode, Json<Value>)> {
    auth.require_admin()?;
    let username = payload.username.trim().to_string();
    validate_username(&username)?;
    password::validate_password(&payload.password)?;
    let display_name = normalize_display_name(payload.display_name, &username)?;
    let password_hash = password::hash_password(payload.password).await?;

    let user = repo::create_user(
        &state.db,
        &username,
        &password_hash,
        &display_name,
        payload.role,
    )
    .await?;
    Ok((StatusCode::CREATED, Json(json!({ "user": user }))))
}

pub async fn update_user(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<i64>,
    Json(payload): Json<UpdateUserRequest>,
) -> AppResult<Json<Value>> {
    auth.require_admin()?;
    let mut user = repo::find_by_id(&state.db, id)
        .await?
        .ok_or_else(|| AppError::NotFound("user not found".into()))?;

    let mut password_changed = false;
    if let Some(display_name) = payload.display_name {
        user.display_name = normalize_display_name(display_name, &user.username)?;
    }
    if let Some(role) = payload.role {
        if user.id == auth.id() && role != Role::Admin {
            return Err(AppError::BadRequest("cannot change your own role".into()));
        }
        if user.role == Role::Admin && role != Role::Admin {
            ensure_not_last_admin(&state, &user).await?;
        }
        user.role = role;
    }
    if let Some(active) = payload.active {
        if user.id == auth.id() && !active {
            return Err(AppError::BadRequest(
                "cannot deactivate your own account".into(),
            ));
        }
        if user.role == Role::Admin && !active {
            ensure_not_last_admin(&state, &user).await?;
        }
        user.active = active;
    }
    if let Some(new_password) = payload.password {
        if user.id == auth.id() {
            return Err(AppError::BadRequest(
                "use change-password for your own account".into(),
            ));
        }
        let old_password = payload.old_password.unwrap_or_default();
        if old_password.is_empty() {
            return Err(AppError::BadRequest(
                "old password is required to change password".into(),
            ));
        }
        let old_valid = password::verify_password(old_password, user.password_hash.clone()).await?;
        if !old_valid {
            return Err(AppError::BadRequest("old password is incorrect".into()));
        }
        password::validate_password(&new_password)?;
        user.password_hash = password::hash_password(new_password).await?;
        password_changed = true;
    }

    repo::save_user(&state.db, &user).await?;
    if password_changed {
        session::revoke_user_sessions(&state.db, user.id, None).await?;
    }
    let updated = repo::find_by_id(&state.db, id)
        .await?
        .ok_or_else(|| AppError::NotFound("user not found".into()))?;
    Ok(Json(json!({ "user": updated })))
}

pub async fn delete_user(
    State(state): State<AppState>,
    auth: AuthUser,
    Path(id): Path<i64>,
) -> AppResult<Json<Value>> {
    auth.require_admin()?;
    if id == auth.id() {
        return Err(AppError::BadRequest(
            "cannot delete your own account".into(),
        ));
    }
    let user = repo::find_by_id(&state.db, id)
        .await?
        .ok_or_else(|| AppError::NotFound("user not found".into()))?;
    if user.role == Role::Admin {
        ensure_not_last_admin(&state, &user).await?;
    }
    repo::delete_user(&state.db, id).await?;
    Ok(Json(json!({ "ok": true })))
}

async fn ensure_not_last_admin(state: &AppState, user: &User) -> AppResult<()> {
    if user.role == Role::Admin && user.active && repo::count_active_admins(&state.db).await? <= 1 {
        return Err(AppError::BadRequest(
            "cannot remove the last administrator".into(),
        ));
    }
    Ok(())
}

fn validate_username(username: &str) -> AppResult<()> {
    let length = username.chars().count();
    if !(MIN_USERNAME_LEN..=MAX_USERNAME_LEN).contains(&length) {
        return Err(AppError::BadRequest(format!(
            "username must be {MIN_USERNAME_LEN}-{MAX_USERNAME_LEN} characters"
        )));
    }
    if !username
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'))
    {
        return Err(AppError::BadRequest(
            "username may only contain letters, digits, dot, underscore or hyphen".into(),
        ));
    }
    Ok(())
}

fn normalize_display_name(display_name: String, username: &str) -> AppResult<String> {
    let trimmed = display_name.trim();
    let value = if trimmed.is_empty() {
        username
    } else {
        trimmed
    };
    if value.chars().count() > MAX_DISPLAY_NAME_LEN {
        return Err(AppError::BadRequest(format!(
            "display name must be at most {MAX_DISPLAY_NAME_LEN} characters"
        )));
    }
    Ok(value.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_username() {
        assert!(validate_username("admin").is_ok());
        assert!(validate_username("a.b-c_1").is_ok());
        assert!(validate_username("ab").is_err());
        assert!(validate_username("bad name").is_err());
    }
}
