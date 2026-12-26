import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type {
  LxdNetwork,
  LxdNetworkForward,
  LxdNetworkForwardPort,
  LxdNetworkLease,
  LxdNetworkState,
} from '@/shared/types/network';

export interface ForwardInput {
  listenAddress: string;
  description?: string;
  ports: LxdNetworkForwardPort[];
}

export async function fetchNetwork(project: string, name: string): Promise<LxdNetwork> {
  const response = await incusRequest<LxdNetwork>(`/1.0/networks/${encodeURIComponent(name)}`, {
    project,
  });
  return response.metadata;
}

export async function fetchNetworkState(project: string, name: string): Promise<LxdNetworkState> {
  const response = await incusRequest<LxdNetworkState>(
    `/1.0/networks/${encodeURIComponent(name)}/state`,
    { project },
  );
  return response.metadata;
}

export async function fetchNetworkForwards(
  project: string,
  name: string,
): Promise<LxdNetworkForward[]> {
  const response = await incusRequest<LxdNetworkForward[]>(
    `/1.0/networks/${encodeURIComponent(name)}/forwards`,
    { project, params: { recursion: 1 } },
  );
  return response.metadata ?? [];
}

export async function createNetworkForward(
  project: string,
  name: string,
  input: ForwardInput,
): Promise<void> {
  const response = await incusRequest(`/1.0/networks/${encodeURIComponent(name)}/forwards`, {
    method: 'POST',
    project,
    body: {
      listen_address: input.listenAddress,
      description: input.description?.trim() ?? '',
      ports: input.ports,
      config: {},
    },
  });
  await settleOperation(response);
}

export async function updateNetworkForward(
  project: string,
  name: string,
  listenAddress: string,
  input: Omit<ForwardInput, 'listenAddress'>,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/networks/${encodeURIComponent(name)}/forwards/${encodeURIComponent(listenAddress)}`,
    {
      method: 'PUT',
      project,
      body: {
        description: input.description?.trim() ?? '',
        ports: input.ports,
        config: {},
      },
    },
  );
  await settleOperation(response);
}

export async function deleteNetworkForward(
  project: string,
  name: string,
  listenAddress: string,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/networks/${encodeURIComponent(name)}/forwards/${encodeURIComponent(listenAddress)}`,
    { method: 'DELETE', project },
  );
  await settleOperation(response);
}

export async function fetchNetworkLeases(
  project: string,
  name: string,
): Promise<LxdNetworkLease[]> {
  const response = await incusRequest<LxdNetworkLease[]>(
    `/1.0/networks/${encodeURIComponent(name)}/leases`,
    { project, params: { recursion: 1 } },
  );
  return response.metadata ?? [];
}
