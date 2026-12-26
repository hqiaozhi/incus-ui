export type LxdCertificateType = 'client' | 'server' | 'metrics' | 'oidc';

export interface LxdCertificate {
  name: string;
  type: LxdCertificateType;
  restricted: boolean;
  projects?: string[];
  certificate: string;
  description?: string;
  fingerprint: string;
}
