import { ApiError, buildIncusUrl, incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type {
  LxdInstance,
  LxdInstanceAction,
  LxdInstanceBackup,
  LxdInstanceSnapshot,
} from '@/shared/types/instance';

export interface CreateInstanceInput {
  name: string;
  type: 'container' | 'virtual-machine';
  description?: string;
  profiles: string[];
  config: Record<string, string>;
  devices: Record<string, Record<string, string>>;
  source?: { type: 'image'; fingerprint: string };
}

export interface UpdateInstanceInput {
  name?: string;
  description?: string;
  type?: 'container' | 'virtual-machine';
  profiles?: string[];
  config?: Record<string, string>;
  devices?: Record<string, Record<string, string>>;
  ephemeral?: boolean;
  stateful?: boolean;
  architecture?: string;
  [key: string]: unknown;
}

export interface CreateBackupInput {
  name: string;
  instanceOnly: boolean;
  optimizedStorage: boolean;
}

export async function fetchInstances(project: string): Promise<LxdInstance[]> {
  const response = await incusRequest<LxdInstance[]>('/1.0/instances', {
    project,
    params: { recursion: 2 },
  });
  return response.metadata ?? [];
}

export async function fetchInstance(project: string, name: string): Promise<LxdInstance> {
  const response = await incusRequest<LxdInstance>(`/1.0/instances/${encodeURIComponent(name)}`, {
    project,
    params: { recursion: 2 },
  });
  return { ...response.metadata, etag: response.etag ?? response.metadata.etag };
}

export async function createInstance(project: string, input: CreateInstanceInput): Promise<void> {
  const response = await incusRequest('/1.0/instances', {
    method: 'POST',
    project,
    body: input,
  });
  await settleOperation(response, 180_000);
}

export async function updateInstance(
  project: string,
  name: string,
  payload: UpdateInstanceInput,
  etag?: string,
): Promise<void> {
  const response = await incusRequest(`/1.0/instances/${encodeURIComponent(name)}`, {
    method: 'PUT',
    project,
    body: payload,
    headers: etag ? { 'If-Match': etag } : undefined,
  });
  await settleOperation(response, 120_000);
}

export async function instanceAction(
  project: string,
  name: string,
  action: LxdInstanceAction,
): Promise<void> {
  const response = await incusRequest(`/1.0/instances/${encodeURIComponent(name)}/state`, {
    method: 'POST',
    project,
    body: { action, stateful: false, force: false },
  });
  await settleOperation(response, 120_000);
}

export async function deleteInstance(project: string, name: string): Promise<void> {
  const response = await incusRequest(`/1.0/instances/${encodeURIComponent(name)}`, {
    method: 'DELETE',
    project,
  });
  await settleOperation(response, 120_000);
}

export async function fetchSnapshots(
  project: string,
  name: string,
): Promise<LxdInstanceSnapshot[]> {
  const response = await incusRequest<LxdInstanceSnapshot[]>(
    `/1.0/instances/${encodeURIComponent(name)}/snapshots`,
    { project, params: { recursion: 1 } },
  );
  return response.metadata ?? [];
}

export async function createSnapshot(
  project: string,
  instanceName: string,
  snapshotName: string,
  stateful: boolean,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/instances/${encodeURIComponent(instanceName)}/snapshots`,
    { method: 'POST', project, body: { name: snapshotName, stateful } },
  );
  await settleOperation(response, 120_000);
}

export async function deleteSnapshot(
  project: string,
  instanceName: string,
  snapshotName: string,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/instances/${encodeURIComponent(instanceName)}/snapshots/${encodeURIComponent(snapshotName)}`,
    { method: 'DELETE', project },
  );
  await settleOperation(response, 60_000);
}

export async function restoreSnapshot(
  project: string,
  instanceName: string,
  snapshotName: string,
): Promise<void> {
  const response = await incusRequest(`/1.0/instances/${encodeURIComponent(instanceName)}`, {
    method: 'PUT',
    project,
    body: { restore: snapshotName, stateful: false },
  });
  await settleOperation(response, 180_000);
}

export async function renameSnapshot(
  project: string,
  instanceName: string,
  snapshotName: string,
  newName: string,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/instances/${encodeURIComponent(instanceName)}/snapshots/${encodeURIComponent(snapshotName)}`,
    { method: 'POST', project, body: { name: newName } },
  );
  await settleOperation(response, 60_000);
}

export async function fetchBackups(
  project: string,
  instanceName: string,
): Promise<LxdInstanceBackup[]> {
  const response = await incusRequest<LxdInstanceBackup[]>(
    `/1.0/instances/${encodeURIComponent(instanceName)}/backups`,
    { project, params: { recursion: 1 } },
  );
  return response.metadata ?? [];
}

export async function createBackup(
  project: string,
  instanceName: string,
  input: CreateBackupInput,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/instances/${encodeURIComponent(instanceName)}/backups`,
    {
      method: 'POST',
      project,
      body: {
        name: input.name,
        instance_only: input.instanceOnly,
        optimized_storage: input.optimizedStorage,
      },
    },
  );
  await settleOperation(response, 600_000);
}

export async function deleteBackup(
  project: string,
  instanceName: string,
  backupName: string,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/instances/${encodeURIComponent(instanceName)}/backups/${encodeURIComponent(backupName)}`,
    { method: 'DELETE', project },
  );
  await settleOperation(response, 120_000);
}

export async function fetchInstanceLogs(project: string, instanceName: string): Promise<string[]> {
  const response = await incusRequest<string[]>(
    `/1.0/instances/${encodeURIComponent(instanceName)}/logs`,
    { project },
  );
  return response.metadata ?? [];
}

/** 日志文件接口返回纯文本，不是 JSON 信封。 */
export async function fetchInstanceLog(
  project: string,
  instanceName: string,
  filename: string,
): Promise<string> {
  const url = buildIncusUrl(
    `/1.0/instances/${encodeURIComponent(instanceName)}/logs/${encodeURIComponent(filename)}`,
    { project },
  );
  const response = await fetch(url, { credentials: 'include' });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new ApiError(text || response.statusText || `HTTP ${response.status}`, response.status);
  }
  return response.text();
}
