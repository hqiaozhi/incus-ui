export interface AuditLog {
  id: number;
  created_at: string;
  user_id: number | null;
  username: string;
  role: string;
  module: string;
  action: string;
  resource: string;
  project: string;
  http_method: string;
  request_path: string;
  query_string: string;
  ip: string;
  user_agent: string;
  status_code: number;
  success: boolean;
  error: string;
  duration_ms: number;
}

export interface AuditLogPage {
  items: AuditLog[];
  total: number;
  page: number;
  page_size: number;
}

export interface AuditLogQuery {
  page?: number;
  page_size?: number;
  username?: string;
  module?: string;
  action?: string;
  success?: string;
  keyword?: string;
  project?: string;
  from?: string;
  to?: string;
}
