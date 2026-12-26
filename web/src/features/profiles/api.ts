import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type { LxdProfile } from '@/shared/types/profile';

import type { ConfigPayload as ProfilePayload } from '@/features/configForm/types';

export async function fetchProfiles(project: string): Promise<LxdProfile[]> {
  const response = await incusRequest<LxdProfile[]>('/1.0/profiles', {
    project,
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}

export async function fetchProfile(project: string, name: string): Promise<LxdProfile> {
  const response = await incusRequest<LxdProfile>(`/1.0/profiles/${encodeURIComponent(name)}`, {
    project,
  });
  return response.metadata;
}

export async function createProfile(project: string, payload: ProfilePayload): Promise<void> {
  const response = await incusRequest('/1.0/profiles', {
    method: 'POST',
    project,
    body: payload,
  });
  await settleOperation(response);
}

export async function updateProfile(
  project: string,
  name: string,
  payload: ProfilePayload,
): Promise<void> {
  const response = await incusRequest(`/1.0/profiles/${encodeURIComponent(name)}`, {
    method: 'PUT',
    project,
    body: payload,
  });
  await settleOperation(response);
}

export async function deleteProfile(project: string, name: string): Promise<void> {
  const response = await incusRequest(`/1.0/profiles/${encodeURIComponent(name)}`, {
    method: 'DELETE',
    project,
  });
  await settleOperation(response);
}
