import { apiRequest } from '@/lib/http';
import type { BackendSettings, BackendTestResult, UpdateBackendPayload } from '@/shared/types/app';

export async function fetchBackendSettings(): Promise<BackendSettings> {
  return apiRequest<BackendSettings>('/settings/backend');
}

export async function updateBackendSettings(
  payload: UpdateBackendPayload,
): Promise<BackendSettings> {
  return apiRequest<BackendSettings>('/settings/backend', {
    method: 'PUT',
    body: payload,
  });
}

export async function testBackendConnection(): Promise<BackendTestResult> {
  return apiRequest<BackendTestResult>('/settings/backend/test', { method: 'POST' });
}
