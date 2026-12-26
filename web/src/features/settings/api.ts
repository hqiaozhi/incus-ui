import { apiRequest } from '@/lib/http';
import type {
  BackendSettings,
  BackendTestResult,
  ImageSettings,
  UpdateBackendPayload,
  UpdateImageSettingsPayload,
} from '@/shared/types/app';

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

export async function fetchImageSettings(): Promise<ImageSettings> {
  return apiRequest<ImageSettings>('/settings/images');
}

export async function updateImageSettings(
  payload: UpdateImageSettingsPayload,
): Promise<ImageSettings> {
  return apiRequest<ImageSettings>('/settings/images', {
    method: 'PUT',
    body: payload,
  });
}
