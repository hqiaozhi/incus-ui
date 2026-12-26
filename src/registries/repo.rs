use sqlx::SqlitePool;

use crate::errors::{AppError, AppResult};
use crate::settings::repo as settings_repo;

use super::model::ImageRegistry;

const KEY_IMAGE_REGISTRIES: &str = "image_registries";

fn builtin(name: &str, description: &str, url: &str) -> ImageRegistry {
    ImageRegistry {
        name: name.to_string(),
        description: description.to_string(),
        protocol: "simplestreams".to_string(),
        url: url.to_string(),
        public: true,
        builtin: true,
    }
}

/// 内置默认镜像仓库（不可删除、不可修改）。
/// 国内镜像优先排列，列表首个即前端默认激活的仓库。
pub fn builtin_registries() -> Vec<ImageRegistry> {
    vec![
        builtin(
            "iscas",
            "中科院软件所开源镜像站（国内）",
            "https://mirrors.iscas.ac.cn/lxc-images",
        ),
        builtin(
            "tuna",
            "清华大学开源软件镜像站（国内）",
            "https://mirrors.tuna.tsinghua.edu.cn/lxc-images",
        ),
        builtin(
            "bfsu",
            "北京外国语大学开源软件镜像站（国内）",
            "https://mirrors.bfsu.edu.cn/lxc-images",
        ),
        builtin(
            "nju",
            "南京大学开源镜像站（国内）",
            "https://mirror.nju.edu.cn/lxc-images",
        ),
        builtin(
            "images.linuxcontainers.org",
            "Linux Containers 官方镜像服务器",
            "https://images.linuxcontainers.org",
        ),
    ]
}

/// 判断名称是否为保留的内置镜像仓库名称。
pub fn is_builtin_name(name: &str) -> bool {
    builtin_registries()
        .iter()
        .any(|registry| registry.name == name)
}

/// 读取用户配置的镜像仓库（不含内置仓库）。
pub async fn load_configured(pool: &SqlitePool) -> AppResult<Vec<ImageRegistry>> {
    let Some(raw) = settings_repo::get(pool, KEY_IMAGE_REGISTRIES).await? else {
        return Ok(Vec::new());
    };
    if raw.trim().is_empty() {
        return Ok(Vec::new());
    }
    let mut registries: Vec<ImageRegistry> = serde_json::from_str(&raw)
        .map_err(|err| AppError::Internal(format!("invalid stored image registries: {err}")))?;
    for registry in &mut registries {
        registry.builtin = false;
    }
    Ok(registries)
}

/// 保存用户配置的镜像仓库。
pub async fn save_configured(pool: &SqlitePool, registries: &[ImageRegistry]) -> AppResult<()> {
    let mut stored = registries.to_vec();
    for registry in &mut stored {
        registry.builtin = false;
    }
    let raw = serde_json::to_string(&stored)
        .map_err(|err| AppError::Internal(format!("serialize image registries: {err}")))?;
    settings_repo::upsert(pool, KEY_IMAGE_REGISTRIES, &raw).await
}

/// 返回完整仓库列表：内置仓库在前，随后是用户配置的仓库。
pub async fn load_all(pool: &SqlitePool) -> AppResult<Vec<ImageRegistry>> {
    let mut registries = builtin_registries();
    registries.extend(load_configured(pool).await?);
    Ok(registries)
}

/// 按名称查找仓库。
pub async fn find(pool: &SqlitePool, name: &str) -> AppResult<Option<ImageRegistry>> {
    Ok(load_all(pool)
        .await?
        .into_iter()
        .find(|registry| registry.name == name))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::auth::seed::test_pool;

    #[tokio::test]
    async fn stores_and_lists_configured_registries() {
        let pool = test_pool().await;
        let builtins = builtin_registries();
        assert!(builtins.len() >= 4);
        assert!(builtins.iter().all(|registry| registry.builtin));
        assert!(builtins[0].url.contains("mirrors.iscas.ac.cn"));
        assert!(
            builtins
                .iter()
                .any(|registry| registry.url.contains("tuna.tsinghua"))
        );
        assert!(is_builtin_name("iscas"));
        assert!(!is_builtin_name("mirror"));

        let initial = load_all(&pool).await.expect("load");
        assert_eq!(initial.len(), builtins.len());
        assert!(initial[0].builtin);

        let custom = ImageRegistry {
            name: "mirror".to_string(),
            description: "本地镜像站".to_string(),
            protocol: "simplestreams".to_string(),
            url: "https://mirror.example.com/lxc-images".to_string(),
            public: true,
            builtin: true, // 保存时应被强制为 false
        };
        save_configured(&pool, &[custom]).await.expect("save");
        let all = load_all(&pool).await.expect("load all");
        assert_eq!(all.len(), builtins.len() + 1);
        let custom_registry = all.last().expect("custom registry");
        assert!(!custom_registry.builtin);
        assert_eq!(custom_registry.url, "https://mirror.example.com/lxc-images");
        assert!(find(&pool, "mirror").await.expect("find").is_some());
        assert!(find(&pool, "missing").await.expect("find").is_none());
    }
}
