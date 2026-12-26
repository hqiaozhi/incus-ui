use std::time::Duration;

use reqwest::Client;
use rustls::ClientConfig;

use crate::config::AppConfig;
use crate::errors::{AppError, AppResult};

use super::tls;

/// 对接 Incus 后端的 HTTP 客户端（mTLS + 证书指纹固定校验）。
#[derive(Clone)]
pub struct IncusClient {
    http: Client,
    ws_tls: ClientConfig,
    base_url: String,
    server_cert_fingerprint: String,
    client_cert_fingerprint: String,
}

impl IncusClient {
    pub fn new(config: &AppConfig) -> AppResult<Self> {
        let material = tls::load_tls_material(
            &config.incus_client_cert,
            &config.incus_client_key,
            &config.incus_server_cert,
        )?;
        Self::from_material(config.incus_backend_url.trim_end_matches('/'), material)
    }

    /// 直接从 PEM 文本构造客户端，用于设置保存前的校验与运行时热切换。
    pub fn from_pem(
        backend_url: &str,
        client_cert_pem: &str,
        client_key_pem: &str,
        server_cert_pem: &str,
    ) -> AppResult<Self> {
        let material =
            tls::load_tls_material_from_pem(client_cert_pem, client_key_pem, server_cert_pem)?;
        Self::from_material(backend_url.trim_end_matches('/'), material)
    }

    fn from_material(base_url: &str, material: tls::TlsMaterial) -> AppResult<Self> {
        // 同一套 mTLS 配置同时用于 HTTP 代理与 WebSocket 代理（终端/控制台）。
        let ws_tls = material.config.clone();
        let http = Client::builder()
            .use_preconfigured_tls(material.config)
            .connect_timeout(Duration::from_secs(15))
            .build()
            .map_err(|err| AppError::Internal(format!("build incus http client: {err}")))?;

        Ok(Self {
            http,
            ws_tls,
            base_url: base_url.to_string(),
            server_cert_fingerprint: material.server_fingerprint,
            client_cert_fingerprint: material.client_fingerprint,
        })
    }

    pub fn http(&self) -> &Client {
        &self.http
    }

    /// WebSocket 客户端复用固定后端证书的 TLS 配置。
    pub fn ws_tls_config(&self) -> &ClientConfig {
        &self.ws_tls
    }

    pub fn base_url(&self) -> &str {
        &self.base_url
    }

    pub fn server_cert_fingerprint(&self) -> &str {
        &self.server_cert_fingerprint
    }

    pub fn client_cert_fingerprint(&self) -> &str {
        &self.client_cert_fingerprint
    }
}
