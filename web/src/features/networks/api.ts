import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type {
  LxdNetwork,
  LxdNetworkAcl,
  LxdNetworkAclRule,
  LxdNetworkAllocation,
} from '@/shared/types/network';

export type CreatableNetworkType = 'bridge' | 'ovn' | 'macvlan' | 'sriov' | 'physical';

export interface CreateNetworkInput {
  name: string;
  type: CreatableNetworkType;
  ipv4Mode?: 'auto' | 'none';
  ipv4Nat?: boolean;
  ipv6Mode?: 'auto' | 'none';
  parent?: string;
}

export interface CreateNetworkAclInput {
  name: string;
  description?: string;
}

export interface UpdateNetworkAclInput {
  description?: string;
  config?: Record<string, string>;
  ingress: LxdNetworkAclRule[];
  egress: LxdNetworkAclRule[];
}

export async function fetchNetworks(project: string): Promise<LxdNetwork[]> {
  const response = await incusRequest<LxdNetwork[]>('/1.0/networks', {
    project,
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}

export async function createNetwork(project: string, input: CreateNetworkInput): Promise<void> {
  const config: Record<string, string> = {};
  if (input.type === 'bridge' || input.type === 'ovn') {
    config['ipv4.address'] = input.ipv4Mode === 'none' ? 'none' : 'auto';
    config['ipv6.address'] = input.ipv6Mode === 'auto' ? 'auto' : 'none';
    if (input.type === 'bridge') {
      config['ipv4.nat'] = String(input.ipv4Nat ?? true);
    }
  }
  if (
    (input.type === 'macvlan' || input.type === 'sriov' || input.type === 'physical') &&
    input.parent?.trim()
  ) {
    config.parent = input.parent.trim();
  }
  const response = await incusRequest('/1.0/networks', {
    method: 'POST',
    project,
    body: {
      name: input.name,
      type: input.type,
      config,
    },
  });
  await settleOperation(response);
}

export interface UpdateNetworkInput {
  description?: string;
  config: Record<string, string>;
}

export async function updateNetwork(
  project: string,
  name: string,
  input: UpdateNetworkInput,
): Promise<void> {
  const response = await incusRequest(`/1.0/networks/${encodeURIComponent(name)}`, {
    method: 'PUT',
    project,
    body: {
      description: input.description ?? '',
      config: input.config,
    },
  });
  await settleOperation(response, 60_000);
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
  const response = await incusRequest('/1.0/network-acls', {
    method: 'POST',
    project,
    body: {
      name: input.name,
      description: input.description?.trim() ?? '',
      config: {},
      ingress: [],
      egress: [],
    },
  });
  await settleOperation(response);
}

export async function updateNetworkAcl(
  project: string,
  name: string,
  input: UpdateNetworkAclInput,
): Promise<void> {
  const response = await incusRequest(`/1.0/network-acls/${encodeURIComponent(name)}`, {
    method: 'PUT',
    project,
    body: {
      description: input.description?.trim() ?? '',
      config: input.config ?? {},
      ingress: input.ingress,
      egress: input.egress,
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
