import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type {
  LxdNetworkZone,
  LxdNetworkZoneRecord,
  LxdNetworkZoneRecordEntry,
} from '@/shared/types/network';

export interface CreateZoneInput {
  name: string;
  description?: string;
}

export interface CreateZoneRecordInput {
  zone: string;
  name: string;
  description?: string;
  entries: LxdNetworkZoneRecordEntry[];
}

export async function fetchZones(project: string): Promise<LxdNetworkZone[]> {
  const response = await incusRequest<LxdNetworkZone[]>('/1.0/network-zones', {
    project,
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}

export async function createZone(project: string, input: CreateZoneInput): Promise<void> {
  const response = await incusRequest('/1.0/network-zones', {
    method: 'POST',
    project,
    body: {
      name: input.name,
      description: input.description?.trim() ?? '',
      config: {},
    },
  });
  await settleOperation(response);
}

export async function deleteZone(project: string, name: string): Promise<void> {
  const response = await incusRequest(`/1.0/network-zones/${encodeURIComponent(name)}`, {
    method: 'DELETE',
    project,
  });
  await settleOperation(response);
}

export async function fetchZoneRecords(
  project: string,
  zone: string,
): Promise<LxdNetworkZoneRecord[]> {
  const response = await incusRequest<LxdNetworkZoneRecord[]>(
    `/1.0/network-zones/${encodeURIComponent(zone)}/records`,
    { project, params: { recursion: 1 } },
  );
  return response.metadata ?? [];
}

export async function createZoneRecord(
  project: string,
  input: CreateZoneRecordInput,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/network-zones/${encodeURIComponent(input.zone)}/records`,
    {
      method: 'POST',
      project,
      body: {
        name: input.name,
        description: input.description?.trim() ?? '',
        entries: input.entries,
        config: {},
      },
    },
  );
  await settleOperation(response);
}

export async function deleteZoneRecord(
  project: string,
  zone: string,
  recordName: string,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/network-zones/${encodeURIComponent(zone)}/records/${encodeURIComponent(recordName)}`,
    { method: 'DELETE', project },
  );
  await settleOperation(response);
}

export interface UpdateZoneInput {
  description?: string;
  config: Record<string, string>;
}

export async function updateZone(
  project: string,
  name: string,
  input: UpdateZoneInput,
): Promise<void> {
  const response = await incusRequest(`/1.0/network-zones/${encodeURIComponent(name)}`, {
    method: 'PUT',
    project,
    body: { description: input.description ?? '', config: input.config },
  });
  await settleOperation(response);
}
