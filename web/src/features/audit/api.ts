import { ApiError, apiRequest } from '@/lib/http';
import type { AuditLogPage, AuditLogQuery } from '@/shared/types/audit';

function buildSearchParams(query: AuditLogQuery): URLSearchParams {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  }
  return search;
}

export async function fetchAuditLogs(query: AuditLogQuery): Promise<AuditLogPage> {
  const search = buildSearchParams(query).toString();
  return apiRequest<AuditLogPage>(`/audit-logs${search ? `?${search}` : ''}`);
}

export async function exportAuditLogs(
  query: Omit<AuditLogQuery, 'page' | 'page_size'>,
): Promise<Blob> {
  const search = buildSearchParams(query).toString();
  const response = await fetch(`/api/audit-logs/export${search ? `?${search}` : ''}`, {
    credentials: 'include',
  });
  if (!response.ok) {
    let message = response.statusText || `HTTP ${response.status}`;
    try {
      const payload = (await response.json()) as { error?: unknown };
      if (typeof payload.error === 'string' && payload.error) {
        message = payload.error;
      }
    } catch {
      // 响应体不是 JSON 时保留 HTTP 状态文案
    }
    throw new ApiError(message, response.status);
  }
  return response.blob();
}
