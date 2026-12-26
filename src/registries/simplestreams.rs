use std::collections::HashMap;
use std::sync::{Arc, LazyLock, OnceLock};
use std::time::{Duration, Instant};

use serde_json::Value;
use tokio::sync::Mutex;

use crate::errors::{AppError, AppResult};

use super::model::RemoteImage;

const CACHE_TTL: Duration = Duration::from_secs(600);
const FETCH_TIMEOUT_SECS: u64 = 180;
pub const DEFAULT_LIMIT: usize = 500;
pub const MAX_LIMIT: usize = 1000;

struct CacheEntry {
    fetched_at: Instant,
    images: Arc<Vec<RemoteImage>>,
}

/// 已解析的远程镜像索引缓存，避免每次搜索都重新下载 images.json。
static CACHE: LazyLock<Mutex<HashMap<String, CacheEntry>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));

fn http_client() -> &'static reqwest::Client {
    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(10))
            .timeout(Duration::from_secs(FETCH_TIMEOUT_SECS))
            .user_agent(concat!("incus-ui/", env!("CARGO_PKG_VERSION")))
            .build()
            .unwrap_or_else(|_| reqwest::Client::new())
    })
}

/// 拉取并解析远程仓库的全部镜像（带内存缓存）。
pub async fn fetch_remote_images(registry_url: &str) -> AppResult<Arc<Vec<RemoteImage>>> {
    {
        let cache = CACHE.lock().await;
        if let Some(entry) = cache.get(registry_url)
            && entry.fetched_at.elapsed() < CACHE_TTL
        {
            return Ok(entry.images.clone());
        }
    }

    let images = Arc::new(load_remote_images(registry_url).await?);
    let mut cache = CACHE.lock().await;
    cache.insert(
        registry_url.to_string(),
        CacheEntry {
            fetched_at: Instant::now(),
            images: images.clone(),
        },
    );
    Ok(images)
}

/// 清空缓存（测试与手动刷新使用）。
pub async fn clear_cache() {
    CACHE.lock().await.clear();
}

async fn load_remote_images(registry_url: &str) -> AppResult<Vec<RemoteImage>> {
    let client = http_client();
    let (index_url, index) = fetch_stream_index(client, registry_url).await?;
    let candidates = resolve_products_urls(registry_url, &index_url, &index)?;
    let mut last_error = String::from("no product index candidates");
    for candidate in candidates {
        match fetch_json(client, &candidate).await {
            Ok(products) => return Ok(parse_products(&products)),
            Err(err) => last_error = format!("{candidate}: {err}"),
        }
    }
    Err(AppError::BadRequest(format!(
        "failed to load registry image index: {last_error}"
    )))
}

/// 获取 simplestreams 索引文档：既支持标准 `{url}/streams/v1/index.json`，
/// 也兼容镜像站常见的 `{url}/meta/simplestreams/v1/index.json` 布局。
async fn fetch_stream_index(
    client: &reqwest::Client,
    registry_url: &str,
) -> AppResult<(String, Value)> {
    let base = registry_url.trim_end_matches('/');
    let mut candidates = Vec::new();
    if base.ends_with(".json") {
        candidates.push(base.to_string());
    } else {
        candidates.push(format!("{base}/streams/v1/index.json"));
        candidates.push(format!("{base}/meta/simplestreams/v1/index.json"));
    }

    let mut last_error = String::from("no index candidates");
    for candidate in candidates {
        match fetch_json(client, &candidate).await {
            Ok(value) if value.get("index").is_some() => return Ok((candidate, value)),
            Ok(_) => last_error = format!("{candidate} is not a simplestreams index"),
            Err(err) => last_error = format!("{candidate}: {err}"),
        }
    }
    Err(AppError::BadRequest(format!(
        "failed to load registry index: {last_error}"
    )))
}

async fn fetch_json(client: &reqwest::Client, url: &str) -> AppResult<Value> {
    let response = client
        .get(url)
        .header(reqwest::header::ACCEPT, "application/json")
        .send()
        .await
        .map_err(|err| AppError::BadRequest(format!("request failed: {err}")))?;
    if !response.status().is_success() {
        return Err(AppError::BadRequest(format!(
            "registry responded with HTTP {}",
            response.status().as_u16()
        )));
    }
    let bytes = response
        .bytes()
        .await
        .map_err(|err| AppError::BadRequest(format!("failed to read registry response: {err}")))?;
    if bytes
        .iter()
        .all(|byte| *byte == 0 || byte.is_ascii_whitespace())
    {
        return Err(AppError::BadRequest(
            "registry returned empty content (mirror unavailable or blocked)".into(),
        ));
    }
    serde_json::from_slice(&bytes)
        .map_err(|err| AppError::BadRequest(format!("invalid registry JSON: {err}")))
}

/// 根据索引中的 image-downloads 条目解析产品索引（images.json）候选地址。
fn resolve_products_urls(
    registry_url: &str,
    index_url: &str,
    index: &Value,
) -> AppResult<Vec<String>> {
    let entries = index
        .get("index")
        .and_then(Value::as_object)
        .ok_or_else(|| AppError::BadRequest("registry index is missing 'index'".into()))?;

    // 优先使用名为 images 的条目，其次任意 image-downloads 数据流
    let entry = entries
        .get("images")
        .filter(|entry| {
            entry
                .get("datatype")
                .and_then(Value::as_str)
                .is_some_and(|datatype| datatype == "image-downloads")
        })
        .or_else(|| {
            entries.values().find(|entry| {
                entry.get("datatype").and_then(Value::as_str) == Some("image-downloads")
            })
        })
        .ok_or_else(|| {
            AppError::BadRequest("registry index has no image-downloads stream".into())
        })?;

    let path = entry
        .get("path")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|path| !path.is_empty())
        .ok_or_else(|| AppError::BadRequest("image stream entry is missing path".into()))?;

    if path.starts_with("http://") || path.starts_with("https://") {
        return Ok(vec![path.to_string()]);
    }

    // 标准 simplestreams 的 path 相对于仓库根地址
    let root = registry_root(registry_url, index_url);
    let direct = format!("{root}/{}", path.trim_start_matches('/'));
    let mut candidates = vec![direct];

    // 兼容元数据位于 /meta/simplestreams/v1/ 且不重写 /streams/ 路径的镜像站
    if index_url.ends_with("/index.json")
        && let Some((dir, _)) = index_url.rsplit_once('/')
    {
        let file = path.rsplit('/').next().unwrap_or(path);
        let mirror_candidate = format!("{dir}/{file}");
        if !candidates.contains(&mirror_candidate) {
            candidates.push(mirror_candidate);
        }
    }

    Ok(candidates)
}

/// 计算 simplestreams 根地址；用户直接填写索引地址时从索引路径反推根地址。
fn registry_root(registry_url: &str, index_url: &str) -> String {
    let base = registry_url.trim_end_matches('/');
    if !base.ends_with(".json") {
        return base.to_string();
    }
    for suffix in [
        "/streams/v1/index.json",
        "/meta/simplestreams/v1/index.json",
    ] {
        if let Some(root) = index_url.strip_suffix(suffix) {
            return root.trim_end_matches('/').to_string();
        }
    }
    index_url
        .rsplit_once('/')
        .map(|(dir, _)| dir.to_string())
        .unwrap_or_else(|| base.to_string())
}

/// 解析产品索引；同时兼容新版 Incus 镜像服务（aliases 字符串、arch 字段）
/// 与旧版 simplestreams（aliases 数组、properties 字段）。
pub fn parse_products(value: &Value) -> Vec<RemoteImage> {
    let Some(products) = value.get("products").and_then(Value::as_object) else {
        return Vec::new();
    };
    let mut images = Vec::new();
    for (product_key, product) in products {
        let aliases = parse_aliases(product.get("aliases"));
        if aliases.is_empty() {
            continue;
        }
        let properties = product.get("properties").and_then(Value::as_object);
        let key_parts: Vec<&str> = product_key.split(':').collect();
        let prop = |key: &str| -> Option<String> {
            properties
                .and_then(|map| map.get(key))
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|text| !text.is_empty())
                .map(str::to_string)
        };
        let field = |key: &str| -> Option<String> {
            product
                .get(key)
                .and_then(Value::as_str)
                .map(str::trim)
                .filter(|text| !text.is_empty())
                .map(str::to_string)
        };

        let os = prop("os")
            .or_else(|| field("os"))
            .or_else(|| key_parts.first().map(|part| part.to_string()))
            .unwrap_or_default();
        let release = prop("release")
            .or_else(|| field("release"))
            .or_else(|| key_parts.get(1).map(|part| part.to_string()))
            .unwrap_or_default();
        let release_title = prop("release_title")
            .or_else(|| field("release_title"))
            .unwrap_or_else(|| release.clone());
        let variant = prop("variant")
            .or_else(|| field("variant"))
            .or_else(|| key_parts.get(3).map(|part| part.to_string()))
            .unwrap_or_default();
        let architecture = prop("architecture")
            .or_else(|| field("arch"))
            .or_else(|| field("architecture"))
            .or_else(|| key_parts.get(2).map(|part| part.to_string()))
            .unwrap_or_default();

        let (version, size, item_keys) = latest_version_info(product);
        let image_type = prop("type")
            .map(|value| normalize_image_type(&value))
            .unwrap_or_else(|| infer_image_type(&item_keys));

        let description = prop("description").unwrap_or_else(|| {
            let variant_part = if variant.is_empty() {
                String::new()
            } else {
                format!(" {variant}")
            };
            format!(
                "{os} {release_title}{variant_part} ({architecture})",
                os = os,
                release_title = release_title
            )
        });

        images.push(RemoteImage {
            product: product_key.clone(),
            aliases,
            description,
            os,
            release,
            release_title,
            variant,
            architecture,
            image_type,
            size,
            version,
        });
    }
    images.sort_by(|left, right| left.aliases.first().cmp(&right.aliases.first()));
    images
}

fn parse_aliases(value: Option<&Value>) -> Vec<String> {
    match value {
        Some(Value::String(text)) => text
            .split(',')
            .map(str::trim)
            .filter(|alias| !alias.is_empty())
            .map(str::to_string)
            .collect(),
        Some(Value::Array(items)) => items
            .iter()
            .filter_map(Value::as_str)
            .map(str::trim)
            .filter(|alias| !alias.is_empty())
            .map(str::to_string)
            .collect(),
        _ => Vec::new(),
    }
}

/// 取最新版本的条目信息：版本号、总体积与条目键集合。
fn latest_version_info(product: &Value) -> (Option<String>, Option<u64>, Vec<String>) {
    let Some(versions) = product.get("versions").and_then(Value::as_object) else {
        return (None, None, Vec::new());
    };
    let preferred = product
        .get("version")
        .and_then(Value::as_str)
        .filter(|version| versions.contains_key(*version));
    let version_key = preferred
        .map(str::to_string)
        .or_else(|| versions.keys().max().cloned());
    let Some(version_key) = version_key else {
        return (None, None, Vec::new());
    };
    let Some(items) = versions
        .get(&version_key)
        .and_then(|entry| entry.get("items"))
        .and_then(Value::as_object)
    else {
        return (Some(version_key), None, Vec::new());
    };

    let mut size: Option<u64> = None;
    let mut keys = Vec::new();
    for (key, item) in items {
        keys.push(key.clone());
        // 跳过增量文件，避免把体积算大
        if key.contains("vcdiff") {
            continue;
        }
        if let Some(item_size) = item.get("size").and_then(Value::as_u64) {
            size = Some(size.unwrap_or(0) + item_size);
        }
    }
    (Some(version_key), size, keys)
}

fn normalize_image_type(value: &str) -> String {
    match value.trim().to_lowercase().as_str() {
        "virtual-machine" | "virtual_machine" | "vm" | "virtualmachine" => {
            "virtual-machine".to_string()
        }
        "both" => "both".to_string(),
        _ => "container".to_string(),
    }
}

/// 根据镜像条目推断类型：同时包含 rootfs 与磁盘镜像时两种类型都支持。
fn infer_image_type(item_keys: &[String]) -> String {
    let has_container = item_keys.iter().any(|key| {
        let lower = key.to_lowercase();
        lower.starts_with("root.") && !lower.ends_with(".qcow2") && !lower.ends_with(".img")
    });
    let has_vm = item_keys.iter().any(|key| {
        let lower = key.to_lowercase();
        lower.ends_with(".qcow2")
            || lower.ends_with(".img")
            || lower.ends_with(".raw")
            || lower.starts_with("disk")
    });
    match (has_container, has_vm) {
        (true, true) => "both".to_string(),
        (false, true) => "virtual-machine".to_string(),
        _ => "container".to_string(),
    }
}

/// 按关键字、架构、类型过滤并限制返回条数，返回 (过滤后总数, 截断后的条目)。
pub fn filter_images(
    images: &[RemoteImage],
    query: Option<&str>,
    arch: Option<&str>,
    image_type: Option<&str>,
    limit: usize,
) -> (usize, Vec<RemoteImage>) {
    let query = query.map(|value| value.trim().to_lowercase());
    let arch = arch.map(|value| value.trim().to_string());
    let image_type = image_type.map(|value| value.trim().to_string());

    let mut matched: Vec<RemoteImage> = images
        .iter()
        .filter(|image| {
            if let Some(arch) = &arch
                && !arch.is_empty()
                && &image.architecture != arch
            {
                return false;
            }
            if let Some(image_type) = &image_type
                && !image_type.is_empty()
                && image.image_type != *image_type
                && image.image_type != "both"
            {
                return false;
            }
            if let Some(query) = &query
                && !query.is_empty()
            {
                let hit = image.description.to_lowercase().contains(query)
                    || image.os.to_lowercase().contains(query)
                    || image.release.to_lowercase().contains(query)
                    || image.release_title.to_lowercase().contains(query)
                    || image.variant.to_lowercase().contains(query)
                    || image.architecture.to_lowercase().contains(query)
                    || image.product.to_lowercase().contains(query)
                    || image
                        .aliases
                        .iter()
                        .any(|alias| alias.to_lowercase().contains(query));
                if !hit {
                    return false;
                }
            }
            true
        })
        .cloned()
        .collect();
    matched.sort_by(|left, right| left.aliases.first().cmp(&right.aliases.first()));
    let total = matched.len();
    matched.truncate(limit.clamp(1, MAX_LIMIT));
    (total, matched)
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn sample_new_format() -> Value {
        json!({
            "products": {
                "alpine:3.21:amd64:pair": {
                    "aliases": "alpine/3.21/pair",
                    "arch": "amd64",
                    "os": "Alpine",
                    "release": "3.21",
                    "release_title": "3.21",
                    "variant": "pair",
                    "versions": {
                        "20261107_13:00": {
                            "items": {
                                "incus.tar.xz": { "size": 900 },
                                "root.tar.xz": { "size": 3000 },
                                "disk.qcow2": { "size": 4000 },
                                "root.20261107_13:00.vcdiff": { "size": 99999 }
                            }
                        }
                    }
                },
                "alpine:3.21:arm64:cloud": {
                    "aliases": "alpine/3.21/cloud,alpine/3.21",
                    "arch": "arm64",
                    "os": "Alpine",
                    "release": "3.21",
                    "release_title": "3.21",
                    "variant": "cloud",
                    "versions": {
                        "20261107_13:00": {
                            "items": {
                                "incus.tar.xz": { "size": 1000 },
                                "root.squashfs": { "size": 2500 }
                            }
                        }
                    }
                },
                "no-alias:1:amd64:default": {
                    "aliases": "",
                    "arch": "amd64",
                    "os": "NoAlias",
                    "release": "1",
                    "release_title": "1",
                    "variant": "default",
                    "versions": {}
                }
            }
        })
    }

    #[test]
    fn parses_new_incus_format_and_infers_types() {
        let images = parse_products(&sample_new_format());
        assert_eq!(images.len(), 2, "无别名产品应被过滤");

        let arm = images
            .iter()
            .find(|image| image.product == "alpine:3.21:arm64:cloud")
            .expect("arm image");
        assert_eq!(
            arm.aliases,
            vec!["alpine/3.21/cloud".to_string(), "alpine/3.21".to_string()]
        );
        assert_eq!(arm.architecture, "arm64");
        assert_eq!(arm.image_type, "container");
        assert_eq!(arm.size, Some(3500));
        assert!(arm.description.contains("Alpine 3.21 cloud"));

        let pair = images
            .iter()
            .find(|image| image.product == "alpine:3.21:amd64:pair")
            .expect("pair image");
        assert_eq!(pair.image_type, "both");
        // 增量文件不计入体积
        assert_eq!(pair.size, Some(7900));
    }

    #[test]
    fn parses_legacy_simplestreams_format() {
        let legacy = json!({
            "products": {
                "ubuntu:noble:amd64:default": {
                    "aliases": ["ubuntu/noble/default", "ubuntu/noble"],
                    "architecture": "amd64",
                    "os": "ubuntu",
                    "release": "noble",
                    "release_title": "24.04 LTS",
                    "variant": "default",
                    "properties": {
                        "os": "ubuntu",
                        "release": "noble",
                        "release_title": "24.04 LTS",
                        "variant": "default",
                        "architecture": "amd64",
                        "description": "Ubuntu 24.04 LTS amd64 (default)",
                        "type": "virtual-machine"
                    },
                    "versions": {
                        "20241201_01:00": {
                            "items": {
                                "rootfs.tar.xz": { "size": 1200 },
                                "lxd.tar.xz": { "size": 300 }
                            }
                        }
                    }
                }
            }
        });
        let images = parse_products(&legacy);
        assert_eq!(images.len(), 1);
        assert_eq!(images[0].image_type, "virtual-machine");
        assert_eq!(images[0].release_title, "24.04 LTS");
        assert_eq!(images[0].size, Some(1500));
        assert_eq!(images[0].description, "Ubuntu 24.04 LTS amd64 (default)");
    }

    #[test]
    fn filters_by_query_arch_and_type() {
        let images = parse_products(&sample_new_format());
        let (total, items) = filter_images(&images, Some("alpine"), None, None, 10);
        assert_eq!(total, 2);
        assert_eq!(items.len(), 2);

        let (total, items) = filter_images(&images, None, Some("arm64"), None, 10);
        assert_eq!(total, 1);
        assert_eq!(items[0].architecture, "arm64");

        // both 类型同时匹配容器与虚拟机筛选
        let (total, _) = filter_images(&images, None, None, Some("virtual-machine"), 10);
        assert_eq!(total, 1);
        let (total, _) = filter_images(&images, None, None, Some("container"), 10);
        assert_eq!(total, 2);

        let (total, items) = filter_images(&images, Some("cloud"), None, None, 1);
        assert_eq!(total, 1);
        assert_eq!(items.len(), 1);
    }

    #[test]
    fn resolves_products_url_from_index() {
        let registry = "https://images.linuxcontainers.org";
        let index = json!({
            "index": {
                "images": {
                    "datatype": "image-downloads",
                    "path": "streams/v1/images.json"
                }
            }
        });
        let urls = resolve_products_urls(
            registry,
            "https://images.linuxcontainers.org/streams/v1/index.json",
            &index,
        )
        .expect("url");
        assert_eq!(
            urls,
            vec!["https://images.linuxcontainers.org/streams/v1/images.json".to_string()]
        );

        // 直接填写索引地址时也能反推根地址
        let urls = resolve_products_urls(
            "https://images.linuxcontainers.org/streams/v1/index.json",
            "https://images.linuxcontainers.org/streams/v1/index.json",
            &index,
        )
        .expect("url");
        assert_eq!(
            urls,
            vec!["https://images.linuxcontainers.org/streams/v1/images.json".to_string()]
        );

        let absolute = json!({
            "index": {
                "images": {
                    "datatype": "image-downloads",
                    "path": "https://cdn.example.com/images.json"
                }
            }
        });
        let urls = resolve_products_urls(
            registry,
            "https://images.linuxcontainers.org/streams/v1/index.json",
            &absolute,
        )
        .expect("url");
        assert_eq!(
            urls,
            vec!["https://cdn.example.com/images.json".to_string()]
        );

        // 国内镜像站：索引位于 /meta/simplestreams/v1/，产品索引回退到同目录
        let mirror_index =
            "https://mirrors.iscas.ac.cn/lxc-images/meta/simplestreams/v1/index.json";
        let urls = resolve_products_urls(
            "https://mirrors.iscas.ac.cn/lxc-images",
            mirror_index,
            &index,
        )
        .expect("url");
        assert_eq!(
            urls,
            vec![
                "https://mirrors.iscas.ac.cn/lxc-images/streams/v1/images.json".to_string(),
                "https://mirrors.iscas.ac.cn/lxc-images/meta/simplestreams/v1/images.json"
                    .to_string(),
            ]
        );
    }
}
