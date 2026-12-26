import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type { LxdNetworkIntegration } from '@/shared/types/network';

export interface CreateIntegrationInput {
  name: string;
  type: string;
  description?: string;
}

/** 网络集成是全局资源，不区分项目。 */
export async function fetchIntegrations(): Promise<LxdNetworkIntegration[]> {
  const response = await incusRequest<LxdNetworkIntegration[]>('/1.0/network-integrations', {
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}

export async function createIntegration(input: CreateIntegrationInput): Promise<void> {
  const response = await incusRequest('/1.0/network-integrations', {
    method: 'POST',
    body: {
      name: input.name,
      type: input.type,
      description: input.description?.trim() ?? '',
      config: {},
    },
  });
  await settleOperation(response);
}

export async function deleteIntegration(name: string): Promise<void> {
  const response = await incusRequest(`/1.0/network-integrations/${encodeURIComponent(name)}`, {
    method: 'DELETE',
  });
  await settleOperation(response);
}

export interface UpdateIntegrationInput {
  description?: string;
  config: Record<string, string>;
}

export async function updateIntegration(
  name: string,
  input: UpdateIntegrationInput,
): Promise<void> {
  const response = await incusRequest(`/1.0/network-integrations/${encodeURIComponent(name)}`, {
    method: 'PUT',
    body: { description: input.description ?? '', config: input.config },
  });
  await settleOperation(response);
}
