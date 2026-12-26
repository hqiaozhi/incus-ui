import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type { LxdImage } from '@/shared/types/image';

export interface PullImageInput {
  server: string;
  alias: string;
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
