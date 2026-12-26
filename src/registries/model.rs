use serde::{Deserialize, Serialize};

/// 镜像仓库配置（应用侧保存，供远程镜像搜索与一键拉取使用）。
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImageRegistry {
    pub name: String,
    #[serde(default)]
    pub description: String,
    #[serde(default = "default_protocol")]
    pub protocol: String,
    pub url: String,
    #[serde(default = "default_public")]
    pub public: bool,
    #[serde(default)]
    pub builtin: bool,
}

fn default_protocol() -> String {
    "simplestreams".to_string()
}

fn default_public() -> bool {
    true
}

/// 创建镜像仓库请求体。
#[derive(Debug, Deserialize)]
pub struct CreateRegistryRequest {
    pub name: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub protocol: Option<String>,
    pub url: String,
    #[serde(default)]
    pub public: Option<bool>,
}

/// 更新镜像仓库请求体（仅允许修改描述、地址与协议）。
#[derive(Debug, Deserialize)]
pub struct UpdateRegistryRequest {
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub protocol: Option<String>,
    #[serde(default)]
    pub url: Option<String>,
    #[serde(default)]
    pub public: Option<bool>,
}

/// 远程镜像搜索的查询参数。
#[derive(Debug, Default, Deserialize)]
pub struct RemoteImagesQuery {
    #[serde(default)]
    pub query: Option<String>,
    #[serde(default)]
    pub arch: Option<String>,
    #[serde(default, rename = "type")]
    pub image_type: Option<String>,
    #[serde(default)]
    pub limit: Option<usize>,
    /// 是否忽略缓存重新拉取（仅管理员可用）
    #[serde(default)]
    pub refresh: Option<bool>,
}

/// 远程镜像条目（由 simplestreams 产品索引归一化而来）。
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RemoteImage {
    /// simplestreams 产品键，例如 `alpine:3.21:amd64:default`
    pub product: String,
    /// 该镜像可用的别名列表，第一个用于一键拉取
    pub aliases: Vec<String>,
    pub description: String,
    pub os: String,
    pub release: String,
    pub release_title: String,
    pub variant: String,
    pub architecture: String,
    /// 镜像类型：container / virtual-machine / both
    pub image_type: String,
    pub size: Option<u64>,
    pub version: Option<String>,
}

/// 远程镜像搜索响应。
#[derive(Debug, Serialize)]
pub struct RemoteImagesResponse {
    /// 过滤后的总条数（未截断前）
    pub total: usize,
    pub items: Vec<RemoteImage>,
}
