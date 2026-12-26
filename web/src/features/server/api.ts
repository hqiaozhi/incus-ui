import { apiRequest, incusRequest } from '@/lib/http';
import type { LxdResources } from '@/shared/types/resources';
import type { LxdSettings } from '@/shared/types/server';
import type { SystemInfo } from '@/shared/types/app';

export async function fetchServerInfo(): Promise<LxdSettings> {
  const response = await incusRequest<LxdSettings>('/1.0');
  return response.metadata;
}

export async function fetchResources(): Promise<LxdResources> {
  const response = await incusRequest<LxdResources>('/1.0/resources');
  return response.metadata;
}

export async function fetchSystemInfo(): Promise<SystemInfo> {
  return apiRequest<SystemInfo>('/system/info');
}
