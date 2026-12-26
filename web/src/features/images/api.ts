import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type { LxdImage, LxdImageAliasEntry } from '@/shared/types/image';

export interface PullImageInput {
  server: string;
  alias: string;
}

export interface CreateImageAliasInput {
  name: string;
  target: string;
  description?: string;
}

export async function fetchImages(project: string): Promise<LxdImage[]> {
  const response = await incusRequest<LxdImage[]>('/1.0/images', {
    project,
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}

export async function deleteImage(project: string, fingerprint: string): Promise<void> {
  const response = await incusRequest(`/1.0/images/${encodeURIComponent(fingerprint)}`, {
    method: 'DELETE',
    project,
  });
  await settleOperation(response);
}

export async function pullImage(project: string, input: PullImageInput): Promise<void> {
  const response = await incusRequest('/1.0/images', {
    method: 'POST',
    project,
    body: {
      source: {
        type: 'image',
        alias: input.alias,
        server: input.server,
        protocol: 'simplestreams',
      },
    },
  });
  await settleOperation(response, 600_000);
}

export async function fetchImageAliases(project: string): Promise<LxdImageAliasEntry[]> {
  const response = await incusRequest<LxdImageAliasEntry[]>('/1.0/images/aliases', {
    project,
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}

export async function createImageAlias(
  project: string,
  input: CreateImageAliasInput,
): Promise<void> {
  const response = await incusRequest('/1.0/images/aliases', {
    method: 'POST',
    project,
    body: {
      name: input.name,
      target: input.target,
      description: input.description?.trim() ?? '',
    },
  });
  await settleOperation(response);
}

export async function deleteImageAlias(project: string, name: string): Promise<void> {
  const response = await incusRequest(`/1.0/images/aliases/${encodeURIComponent(name)}`, {
    method: 'DELETE',
    project,
  });
  await settleOperation(response);
}
