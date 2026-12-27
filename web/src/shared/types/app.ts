export type UserRole = 'admin' | 'user';

export interface AppUser {
  id: number;
  username: string;
  display_name: string;
  role: UserRole;
  active: boolean;
  created_at: string;
  updated_at: string;
  last_login_at: string | null;
}

export interface SystemInfo {
  version: string;
  backend_url: string;
  server_cert_fingerprint: string;
  client_cert_fingerprint: string;
  session_ttl_secs: number;
}

export interface BackendProfile {
  id: string;
  backend_url: string;
  client_cert_fingerprint: string;
  server_cert_fingerprint: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BackendProfileListResponse {
  profiles: BackendProfile[];
}

export interface BackendProfilePayload {
  backend_url: string;
  client_cert_pem?: string;
  client_key_pem?: string;
  server_cert_pem?: string;
}

export interface BackendProfileCertificates {
  client_cert_pem: string;
  client_key_pem: string;
  server_cert_pem: string;
}

export interface BackendTestResult {
  ok: boolean;
  status: number | null;
  server_version: string | null;
  error: string | null;
}

export interface ImageSettings {
  max_concurrent_downloads: number;
}

export interface UpdateImageSettingsPayload {
  max_concurrent_downloads: number;
}

export interface SecuritySettings {
  captcha_rate_limit_per_minute: number;
  session_ttl_secs: number;
}

export interface UpdateSecuritySettingsPayload {
  captcha_rate_limit_per_minute: number;
  session_ttl_secs: number;
}

export interface UserListResponse {
  users: AppUser[];
}

export interface UserResponse {
  user: AppUser;
}

export interface CreateUserPayload {
  username: string;
  password: string;
  display_name?: string;
  role: UserRole;
}

export interface UpdateUserPayload {
  display_name?: string;
  role?: UserRole;
  active?: boolean;
  old_password?: string;
  password?: string;
}
