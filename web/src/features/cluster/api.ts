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
