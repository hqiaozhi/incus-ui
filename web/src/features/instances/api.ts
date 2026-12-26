import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type { LxdInstance, LxdInstanceAction, LxdInstanceSnapshot } from '@/shared/types/instance';

export interface CreateInstanceInput {
  name: string;
  type: 'container' | 'virtual-machine';
  fingerprint: string;
  profile: string;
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
  return response.metadata;
}

export async function createInstance(project: string, input: CreateInstanceInput): Promise<void> {
  const response = await incusRequest('/1.0/instances', {
    method: 'POST',
    project,
    body: {
      name: input.name,
      type: input.type,
      source: { type: 'image', fingerprint: input.fingerprint },
      profiles: [input.profile],
      config: {},
    },
  });
  await settleOperation(response, 180_000);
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
