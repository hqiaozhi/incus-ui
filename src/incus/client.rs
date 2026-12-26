use std::time::Duration;

use reqwest::Client;

use crate::config::AppConfig;
use crate::errors::{AppError, AppResult};

use super::tls;

/// 对接 Incus 后端的 HTTP 客户端（mTLS + 证书指纹固定校验）。
#[derive(Clone)]
pub struct IncusClient {
    http: Client,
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

        let http = Client::builder()
            .use_preconfigured_tls(material.config)
            .timeout(Duration::from_secs(120))
            .build()
            .map_err(|err| AppError::Internal(format!("build incus http client: {err}")))?;

        Ok(Self {
            http,
            base_url: config.incus_backend_url.trim_end_matches('/').to_string(),
            server_cert_fingerprint: material.server_fingerprint,
            client_cert_fingerprint: material.client_fingerprint,
        })
    }

    pub fn http(&self) -> &Client {
        &self.http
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
