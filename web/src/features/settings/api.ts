import { apiRequest } from '@/lib/http';
import type {
  BackendProfile,
  BackendProfileCertificates,
  BackendProfileListResponse,
  BackendProfilePayload,
  BackendTestResult,
  ImageSettings,
  SecuritySettings,
  UpdateImageSettingsPayload,
  UpdateSecuritySettingsPayload,
} from '@/shared/types/app';

export async function fetchBackendProfiles(): Promise<BackendProfile[]> {
  const response = await apiRequest<BackendProfileListResponse>('/settings/backends');
  return response.profiles;
}

export async function createBackendProfile(
  payload: BackendProfilePayload,
): Promise<BackendProfile> {
  return apiRequest<BackendProfile>('/settings/backends', {
    method: 'POST',
    body: payload,
  });
}

export async function updateBackendProfile(
  id: string,
  payload: BackendProfilePayload,
): Promise<BackendProfile> {
  return apiRequest<BackendProfile>(`/settings/backends/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
  });
}

export async function deleteBackendProfile(id: string): Promise<void> {
  return apiRequest<void>(`/settings/backends/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function activateBackendProfile(id: string): Promise<BackendProfile> {
  return apiRequest<BackendProfile>(`/settings/backends/${encodeURIComponent(id)}/activate`, {
    method: 'POST',
  });
}

export async function testBackendProfile(id: string): Promise<BackendTestResult> {
  return apiRequest<BackendTestResult>(`/settings/backends/${encodeURIComponent(id)}/test`, {
    method: 'POST',
  });
}

export async function fetchBackendProfileCertificates(
  id: string,
): Promise<BackendProfileCertificates> {
  return apiRequest<BackendProfileCertificates>(
    `/settings/backends/${encodeURIComponent(id)}/certificates`,
  );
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

export async function fetchSecuritySettings(): Promise<SecuritySettings> {
  return apiRequest<SecuritySettings>('/settings/security');
}

export async function updateSecuritySettings(
  payload: UpdateSecuritySettingsPayload,
): Promise<SecuritySettings> {
  return apiRequest<SecuritySettings>('/settings/security', {
    method: 'PUT',
    body: payload,
  });
}
