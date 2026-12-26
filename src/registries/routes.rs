use axum::Json;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;

use crate::auth::AuthUser;
use crate::errors::{AppError, AppResult};
use crate::infra::state::AppState;

use super::model::{
    CreateRegistryRequest, ImageRegistry, RemoteImagesQuery, RemoteImagesResponse,
    UpdateRegistryRequest,
};
use super::repo;
use super::simplestreams::{self, DEFAULT_LIMIT};

/// 列出全部镜像仓库（内置 + 已配置）。
pub async fn list_registries(
    State(state): State<AppState>,
    _user: AuthUser,
) -> AppResult<Json<Vec<ImageRegistry>>> {
    let registries = repo::load_all(&state.db).await?;
    Ok(Json(registries))
}

/// 新增镜像仓库（仅管理员）。
pub async fn create_registry(
    State(state): State<AppState>,
    user: AuthUser,
    Json(payload): Json<CreateRegistryRequest>,
) -> AppResult<(StatusCode, Json<ImageRegistry>)> {
    user.require_admin()?;
    let name = validate_name(&payload.name)?;
    let builtin = repo::builtin_registry();
    if name == builtin.name {
        return Err(AppError::BadRequest(format!(
            "registry name '{name}' is reserved"
        )));
    }
    let mut registries = repo::load_configured(&state.db).await?;
    if registries.iter().any(|registry| registry.name == name) {
        return Err(AppError::BadRequest(format!(
            "registry '{name}' already exists"
        )));
    }
    let protocol = validate_protocol(payload.protocol.as_deref())?;
    let url = validate_url(&payload.url)?;
    let registry = ImageRegistry {
        name,
        description: payload.description.trim().to_string(),
        protocol,
        url,
        public: payload.public.unwrap_or(true),
        builtin: false,
    };
    registries.push(registry.clone());
    repo::save_configured(&state.db, &registries).await?;
    Ok((StatusCode::CREATED, Json(registry)))
}

/// 更新镜像仓库（仅管理员）。
pub async fn update_registry(
    State(state): State<AppState>,
    user: AuthUser,
    Path(name): Path<String>,
    Json(payload): Json<UpdateRegistryRequest>,
) -> AppResult<Json<ImageRegistry>> {
    user.require_admin()?;
    let mut registries = repo::load_configured(&state.db).await?;
    let registry = registries
        .iter_mut()
        .find(|registry| registry.name == name)
        .ok_or_else(|| AppError::NotFound(format!("image registry '{name}' not found")))?;
    if let Some(description) = payload.description {
        registry.description = description.trim().to_string();
    }
    if let Some(protocol) = payload.protocol {
        registry.protocol = validate_protocol(Some(&protocol))?;
    }
    if let Some(url) = payload.url {
        registry.url = validate_url(&url)?;
    }
    if let Some(public) = payload.public {
        registry.public = public;
    }
    let updated = registry.clone();
    repo::save_configured(&state.db, &registries).await?;
    Ok(Json(updated))
}

/// 删除镜像仓库（仅管理员，内置仓库不可删除）。
pub async fn delete_registry(
    State(state): State<AppState>,
    user: AuthUser,
    Path(name): Path<String>,
) -> AppResult<StatusCode> {
    user.require_admin()?;
    let builtin = repo::builtin_registry();
    if name == builtin.name {
        return Err(AppError::BadRequest(
            "builtin registry cannot be deleted".into(),
        ));
    }
    let mut registries = repo::load_configured(&state.db).await?;
    let before = registries.len();
    registries.retain(|registry| registry.name != name);
    if registries.len() == before {
        return Err(AppError::NotFound(format!(
            "image registry '{name}' not found"
        )));
    }
    repo::save_configured(&state.db, &registries).await?;
    Ok(StatusCode::NO_CONTENT)
}

/// 搜索远程仓库中的镜像列表。
pub async fn search_registry_images(
    State(state): State<AppState>,
    user: AuthUser,
    Path(name): Path<String>,
    Query(query): Query<RemoteImagesQuery>,
) -> AppResult<Json<RemoteImagesResponse>> {
    let registry = repo::find(&state.db, &name)
        .await?
        .ok_or_else(|| AppError::NotFound(format!("image registry '{name}' not found")))?;
    if registry.protocol != "simplestreams" {
        return Err(AppError::BadRequest(format!(
            "registry protocol '{}' does not support remote image listing",
            registry.protocol
        )));
    }
    if query.refresh.unwrap_or(false) {
        user.require_admin()?;
        simplestreams::clear_cache().await;
    }
    let images = simplestreams::fetch_remote_images(&registry.url).await?;
    let limit = query.limit.unwrap_or(DEFAULT_LIMIT);
    let (total, items) = simplestreams::filter_images(
        &images,
        query.query.as_deref(),
        query.arch.as_deref(),
        query.image_type.as_deref(),
        limit,
    );
    Ok(Json(RemoteImagesResponse { total, items }))
}

fn validate_name(name: &str) -> AppResult<String> {
    let trimmed = name.trim();
    if trimmed.is_empty() || trimmed.len() > 63 {
        return Err(AppError::BadRequest(
            "registry name must be 1-63 characters".into(),
        ));
    }
    if !trimmed
        .chars()
        .all(|ch| ch.is_ascii_alphanumeric() || matches!(ch, '.' | '_' | '-'))
    {
        return Err(AppError::BadRequest(
            "registry name may only contain letters, digits, '.', '_' and '-'".into(),
        ));
    }
    Ok(trimmed.to_string())
}

fn validate_protocol(protocol: Option<&str>) -> AppResult<String> {
    let value = protocol
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or("simplestreams");
    if value != "simplestreams" {
        return Err(AppError::BadRequest(
            "only simplestreams registries are supported".into(),
        ));
    }
    Ok(value.to_string())
}

fn validate_url(url: &str) -> AppResult<String> {
    let trimmed = url.trim().trim_end_matches('/');
    let parsed = reqwest::Url::parse(trimmed)
        .map_err(|err| AppError::BadRequest(format!("invalid registry url: {err}")))?;
    if !matches!(parsed.scheme(), "http" | "https") || parsed.host_str().is_none() {
        return Err(AppError::BadRequest(
            "registry url must be an http(s) URL with host".into(),
        ));
    }
    Ok(trimmed.to_string())
}

#[cfg(test)]
mod tests {
    use super::{validate_name, validate_protocol, validate_url};

    #[test]
    fn validates_registry_fields() {
        assert_eq!(
            validate_name(" my-mirror_1.io ").expect("name"),
            "my-mirror_1.io"
        );
        assert!(validate_name("").is_err());
        assert!(validate_name("bad/name").is_err());

        assert_eq!(validate_protocol(None).expect("protocol"), "simplestreams");
        assert!(validate_protocol(Some("oci")).is_err());

        assert_eq!(
            validate_url("https://images.linuxcontainers.org/").expect("url"),
            "https://images.linuxcontainers.org"
        );
        assert!(validate_url("ftp://example.com").is_err());
        assert!(validate_url("not a url").is_err());
    }
}
