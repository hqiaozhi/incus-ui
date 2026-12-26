import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type { LxdCluster, LxdClusterGroup, LxdClusterMember } from '@/shared/types/cluster';

export interface CreateClusterGroupInput {
  name: string;
  description?: string;
  members?: string[];
}

export async function fetchClusterInfo(): Promise<LxdCluster> {
  const response = await incusRequest<LxdCluster>('/1.0/cluster');
  return response.metadata;
}

export async function fetchClusterMembers(): Promise<LxdClusterMember[]> {
  const response = await incusRequest<LxdClusterMember[]>('/1.0/cluster/members', {
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}

export async function fetchClusterGroups(): Promise<LxdClusterGroup[]> {
  const response = await incusRequest<LxdClusterGroup[]>('/1.0/cluster/groups', {
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}

export async function createClusterGroup(input: CreateClusterGroupInput): Promise<void> {
  const response = await incusRequest('/1.0/cluster/groups', {
    method: 'POST',
    body: {
      name: input.name,
      description: input.description?.trim() ?? '',
      members: input.members ?? [],
    },
  });
  await settleOperation(response);
}

export async function deleteClusterGroup(name: string): Promise<void> {
  const response = await incusRequest(`/1.0/cluster/groups/${encodeURIComponent(name)}`, {
    method: 'DELETE',
  });
  await settleOperation(response);
}

export interface UpdateClusterGroupInput {
  description: string;
  members: string[];
}

export async function updateClusterGroup(name: string, input: UpdateClusterGroupInput): Promise<void> {
  const response = await incusRequest(`/1.0/cluster/groups/${encodeURIComponent(name)}`, {
    method: 'PUT',
    body: input,
  });
  await settleOperation(response);
}

export type ClusterMemberAction = 'evacuate' | 'restore';

export async function updateClusterMemberState(
  name: string,
  action: ClusterMemberAction,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/cluster/members/${encodeURIComponent(name)}/state`,
    {
      method: 'POST',
      body: { action },
    },
  );
  await settleOperation(response, 600_000);
}

export interface UpdateClusterMemberInput {
  roles: string[];
  failure_domain: string;
  description: string;
  config: Record<string, string>;
  groups: string[];
}

export async function updateClusterMember(
  name: string,
  input: UpdateClusterMemberInput,
): Promise<void> {
  const response = await incusRequest(`/1.0/cluster/members/${encodeURIComponent(name)}`, {
    method: 'PUT',
    body: input,
  });
  await settleOperation(response);
}
