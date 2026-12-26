import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type { LxdNetwork } from '@/shared/types/network';

export interface CreateNetworkInput {
  name: string;
  ipv4Mode: 'auto' | 'none';
  ipv4Nat: boolean;
  ipv6Mode: 'auto' | 'none';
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
