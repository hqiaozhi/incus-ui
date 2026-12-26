import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type { LxdNetwork, LxdNetworkAcl, LxdNetworkAllocation } from '@/shared/types/network';

export interface CreateNetworkInput {
  name: string;
  ipv4Mode: 'auto' | 'none';
  ipv4Nat: boolean;
  ipv6Mode: 'auto' | 'none';
}

export interface CreateNetworkAclInput {
  name: string;
  description?: string;
  defaultIngressAction?: 'allow' | 'reject' | 'drop';
  defaultEgressAction?: 'allow' | 'reject' | 'drop';
}

export async function fetchNetworks(project: string): Promise<LxdNetwork[]> {
  const response = await incusRequest<LxdNetwork[]>('/1.0/networks', {
    project,
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}

export async function createNetwork(project: string, input: CreateNetworkInput): Promise<void> {
  const response = await incusRequest('/1.0/networks', {
    method: 'POST',
    project,
    body: {
      name: input.name,
      type: 'bridge',
      config: {
        'ipv4.address': input.ipv4Mode === 'auto' ? 'auto' : 'none',
        'ipv4.nat': String(input.ipv4Nat),
        'ipv6.address': input.ipv6Mode === 'auto' ? 'auto' : 'none',
      },
    },
  });
  await settleOperation(response);
}

export async function deleteNetwork(project: string, name: string): Promise<void> {
  const response = await incusRequest(`/1.0/networks/${encodeURIComponent(name)}`, {
    method: 'DELETE',
    project,
  });
  await settleOperation(response);
}

export async function fetchNetworkAcls(project: string): Promise<LxdNetworkAcl[]> {
  const response = await incusRequest<LxdNetworkAcl[]>('/1.0/network-acls', {
    project,
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}

export async function createNetworkAcl(
  project: string,
  input: CreateNetworkAclInput,
): Promise<void> {
  const config: Record<string, string> = {};
  if (input.defaultIngressAction) {
    config['security.acls.default.ingress.action'] = input.defaultIngressAction;
  }
  if (input.defaultEgressAction) {
    config['security.acls.default.egress.action'] = input.defaultEgressAction;
  }
  const response = await incusRequest('/1.0/network-acls', {
    method: 'POST',
    project,
    body: {
      name: input.name,
      description: input.description?.trim() ?? '',
      config,
      ingress: [],
      egress: [],
    },
  });
  await settleOperation(response);
}

export async function deleteNetworkAcl(project: string, name: string): Promise<void> {
  const response = await incusRequest(`/1.0/network-acls/${encodeURIComponent(name)}`, {
    method: 'DELETE',
    project,
  });
  await settleOperation(response);
}

export async function fetchNetworkAllocations(project: string): Promise<LxdNetworkAllocation[]> {
  const response = await incusRequest<LxdNetworkAllocation[]>('/1.0/network-allocations', {
    project,
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}
