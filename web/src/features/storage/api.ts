import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type { LxdStoragePool, LxdStorageVolume } from '@/shared/types/storage';

export interface CreatePoolInput {
  name: string;
  driver: string;
  source?: string;
}

export interface CreateVolumeInput {
  name: string;
  contentType: 'filesystem' | 'block';
}

export async function fetchStoragePools(project: string): Promise<LxdStoragePool[]> {
  const response = await incusRequest<LxdStoragePool[]>('/1.0/storage-pools', {
    project,
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}

export async function fetchStoragePool(project: string, pool: string): Promise<LxdStoragePool> {
  const response = await incusRequest<LxdStoragePool>(
    `/1.0/storage-pools/${encodeURIComponent(pool)}`,
    { project },
  );
  return response.metadata;
}

export async function createStoragePool(input: CreatePoolInput): Promise<void> {
  const config: Record<string, string> = {};
  if (input.source?.trim()) {
    config.source = input.source.trim();
  }
  const response = await incusRequest('/1.0/storage-pools', {
    method: 'POST',
    body: { name: input.name, driver: input.driver, config },
  });
  await settleOperation(response);
}

export async function deleteStoragePool(name: string): Promise<void> {
  const response = await incusRequest(`/1.0/storage-pools/${encodeURIComponent(name)}`, {
    method: 'DELETE',
  });
  await settleOperation(response);
}

export async function fetchVolumes(project: string, pool: string): Promise<LxdStorageVolume[]> {
  const response = await incusRequest<LxdStorageVolume[]>(
    `/1.0/storage-pools/${encodeURIComponent(pool)}/volumes`,
    { project, params: { recursion: 1 } },
  );
  return response.metadata ?? [];
}

export async function createVolume(
  project: string,
  pool: string,
  input: CreateVolumeInput,
): Promise<void> {
  const response = await incusRequest(`/1.0/storage-pools/${encodeURIComponent(pool)}/volumes`, {
    method: 'POST',
    project,
    body: {
      name: input.name,
      type: 'custom',
      content_type: input.contentType,
      config: {},
    },
  });
  await settleOperation(response);
}

export async function deleteVolume(
  project: string,
  pool: string,
  volumeType: string,
  name: string,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/storage-pools/${encodeURIComponent(pool)}/volumes/${encodeURIComponent(volumeType)}/${encodeURIComponent(name)}`,
    { method: 'DELETE', project },
  );
  await settleOperation(response);
}
