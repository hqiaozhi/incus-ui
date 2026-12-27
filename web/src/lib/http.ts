import type { LxdApiResponse } from '@/shared/types/apiResponse';

const API_BASE = '/api';
const INCUS_BASE = '/api/incus';

export const UNAUTHORIZED_EVENT = 'incus-ui:unauthorized';

export class ApiError extends Error {
  readonly status: number;
  readonly retryAfter: number | null;

  constructor(message: string, status: number, retryAfter: number | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

export interface LxdEnvelope<T> {
  type: string;
  status: string;
  status_code: number;
  operation: string;
  error_code: number;
  error: string;
  metadata: T;
  etag?: string;
}

export interface ApiRequestOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export interface IncusRequestOptions extends ApiRequestOptions {
  project?: string;
  params?: Record<string, string | number | boolean | undefined>;
}

function notifyUnauthorized(path: string): void {
  if (path.startsWith('/auth/') || typeof window === 'undefined') {
    return;
  }
  window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
}

async function toApiError(response: Response): Promise<ApiError> {
  let message = response.statusText || `HTTP ${response.status}`;
  let retryAfter: number | null = null;
  const headerRetry = Number(response.headers.get('Retry-After'));
  if (Number.isFinite(headerRetry) && headerRetry > 0) {
    retryAfter = Math.ceil(headerRetry);
  }
  try {
    const payload = (await response.json()) as {
      error?: unknown;
      retry_after_secs?: unknown;
    };
    if (typeof payload.error === 'string' && payload.error) {
      message = payload.error;
    }
    if (
      typeof payload.retry_after_secs === 'number' &&
      Number.isFinite(payload.retry_after_secs) &&
      payload.retry_after_secs > 0
    ) {
      retryAfter = Math.ceil(payload.retry_after_secs);
    }
  } catch {
    // 响应体不是 JSON 时保留 HTTP 状态文案
  }
  return new ApiError(message, response.status, retryAfter);
}

function buildInit(options: ApiRequestOptions): RequestInit {
  const headers: Record<string, string> = { Accept: 'application/json', ...options.headers };
  const init: RequestInit = {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers,
    signal: options.signal,
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(options.body);
  }
  return init;
}

/** 调用 Rust 服务的 /api 接口（认证、用户、系统信息）。 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, buildInit(options));
  if (!response.ok) {
    if (response.status === 401) {
      notifyUnauthorized(path);
    }
    throw await toApiError(response);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export function buildIncusUrl(
  path: string,
  options: Pick<IncusRequestOptions, 'project' | 'params'> = {},
): string {
  const search = new URLSearchParams();
  if (options.project) {
    search.set('project', options.project);
  }
  for (const [key, value] of Object.entries(options.params ?? {})) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return `${INCUS_BASE}${path}${query ? `?${query}` : ''}`;
}

/** 调用经 Rust 代理的 Incus REST API。 */
export async function incusRequest<T>(
  path: string,
  options: IncusRequestOptions = {},
): Promise<LxdEnvelope<T>> {
  const response = await fetch(buildIncusUrl(path, options), buildInit(options));
  if (!response.ok) {
    if (response.status === 401) {
      notifyUnauthorized(path);
    }
    throw await toApiError(response);
  }
  const text = await response.text();
  if (!text) {
    const empty: LxdApiResponse<T> = { metadata: undefined as T };
    return {
      type: 'sync',
      status: 'Success',
      status_code: 200,
      operation: '',
      error_code: 0,
      error: '',
      metadata: empty.metadata,
    };
  }
  const envelope = JSON.parse(text) as LxdEnvelope<T>;
  if (envelope.type === 'error') {
    throw new ApiError(envelope.error || 'Incus request failed', envelope.error_code || 500);
  }
  const etag = response.headers.get('etag');
  if (etag) envelope.etag = etag;
  return envelope;
}
