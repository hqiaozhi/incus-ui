/** 将 PEM 证书转换为 Incus POST /1.0/certificates 需要的 base64（不含 PEM 头尾与换行）。 */
export function pemToBase64(pem: string): string {
  return pem
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('-----'))
    .join('');
}

/** 统一证书指纹格式，便于比较 94:CE:... 与 94ce...。 */
export function normalizeFingerprint(value?: string | null): string {
  return (value ?? '').replace(/:/g, '').toLowerCase();
}
