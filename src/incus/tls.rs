use std::fs;
use std::io::Cursor;
use std::path::Path;
use std::sync::Arc;

use rustls::ClientConfig;
use rustls::pki_types::{CertificateDer, PrivateKeyDer};
use sha2::{Digest, Sha256};

use crate::errors::{AppError, AppResult};

use super::verifier::PinnedCertVerifier;

pub struct TlsMaterial {
    pub config: ClientConfig,
    pub server_fingerprint: String,
    pub client_fingerprint: String,
}

/// 加载 mTLS 材料，并构造“只信任固定后端证书”的 rustls 配置。
pub fn load_tls_material(
    client_cert_path: &Path,
    client_key_path: &Path,
    server_cert_path: &Path,
) -> AppResult<TlsMaterial> {
    let client_certs = read_certs(client_cert_path)?;
    let client_key = read_private_key(client_key_path)?;
    let server_certs = read_certs(server_cert_path)?;
    let pinned_der = server_certs
        .first()
        .ok_or_else(|| AppError::Internal("pinned server certificate is empty".into()))?
        .to_vec();

    let server_fingerprint = fingerprint(&pinned_der);
    let client_fingerprint = fingerprint(client_certs[0].as_ref());

    // rustls 0.23.48 因 ring 暂不支持后量子算法而标记弃用；本项目最小依赖选用 ring provider。
    #[allow(deprecated)]
    let provider = Arc::new(rustls::crypto::ring::default_provider());
    let mut config = ClientConfig::builder_with_provider(provider.clone())
        .with_safe_default_protocol_versions()
        .map_err(|err| AppError::Internal(format!("tls protocol versions: {err}")))?
        .dangerous()
        .with_custom_certificate_verifier(Arc::new(PinnedCertVerifier::new(pinned_der, provider)))
        .with_client_auth_cert(client_certs, client_key)
        .map_err(|err| AppError::Internal(format!("tls client certificate: {err}")))?;
    config.alpn_protocols = vec![b"http/1.1".to_vec()];

    Ok(TlsMaterial {
        config,
        server_fingerprint,
        client_fingerprint,
    })
}

fn read_certs(path: &Path) -> AppResult<Vec<CertificateDer<'static>>> {
    let bytes = fs::read(path).map_err(|err| {
        AppError::Internal(format!(
            "failed to read certificate {}: {err}",
            path.display()
        ))
    })?;
    let mut cursor = Cursor::new(bytes);
    let certs = rustls_pemfile::certs(&mut cursor)
        .collect::<Result<Vec<_>, _>>()
        .map_err(|err| {
            AppError::Internal(format!(
                "failed to parse certificate {}: {err}",
                path.display()
            ))
        })?;
    if certs.is_empty() {
        return Err(AppError::Internal(format!(
            "no certificate found in {}",
            path.display()
        )));
    }
    Ok(certs)
}

fn read_private_key(path: &Path) -> AppResult<PrivateKeyDer<'static>> {
    let bytes = fs::read(path).map_err(|err| {
        AppError::Internal(format!(
            "failed to read private key {}: {err}",
            path.display()
        ))
    })?;
    let mut cursor = Cursor::new(bytes);
    rustls_pemfile::private_key(&mut cursor)
        .map_err(|err| {
            AppError::Internal(format!(
                "failed to parse private key {}: {err}",
                path.display()
            ))
        })?
        .ok_or_else(|| AppError::Internal(format!("no private key found in {}", path.display())))
}

/// 证书 DER 的 SHA-256 指纹，格式为冒号分隔的大写十六进制。
pub fn fingerprint(der: &[u8]) -> String {
    Sha256::digest(der)
        .iter()
        .map(|byte| format!("{byte:02X}"))
        .collect::<Vec<_>>()
        .join(":")
}

#[cfg(test)]
mod tests {
    use super::fingerprint;

    #[test]
    fn fingerprint_is_colon_separated_uppercase_hex() {
        let value = fingerprint(b"incus");
        assert_eq!(value.len(), 32 * 3 - 1);
        assert!(value.chars().all(|c| c.is_ascii_hexdigit() || c == ':'));
        assert_eq!(value, value.to_uppercase());
    }
}
