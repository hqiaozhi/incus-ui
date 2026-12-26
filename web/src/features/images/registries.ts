import { apiRequest } from '@/lib/http';

export interface ImageRegistry {
  name: string;
  description: string;
  protocol: string;
  url: string;
  public: boolean;
  builtin: boolean;
}

export interface CreateRegistryInput {
  name: string;
  description?: string;
  url: string;
}

export interface RemoteImage {
  product: string;
  aliases: string[];
  description: string;
  os: string;
  release: string;
  release_title: string;
  variant: string;
  architecture: string;
  image_type: string;
  size: number | null;
  version: string | null;
}

export interface RemoteImagesResult {
  total: number;
  items: RemoteImage[];
}

export interface RemoteImagesFilters {
  query?: string;
  arch?: string;
  type?: string;
}

export async function fetchRegistries(): Promise<ImageRegistry[]> {
  return apiRequest<ImageRegistry[]>('/image-registries');
}

export async function createRegistry(input: CreateRegistryInput): Promise<ImageRegistry> {
  return apiRequest<ImageRegistry>('/image-registries', {
    method: 'POST',
    body: {
      name: input.name.trim(),
      description: input.description?.trim() ?? '',
      protocol: 'simplestreams',
      url: input.url.trim(),
    },
  });
}

export async function deleteRegistry(name: string): Promise<void> {
  await apiRequest(`/image-registries/${encodeURIComponent(name)}`, { method: 'DELETE' });
}

export async function fetchRegistryImages(
  name: string,
  filters: RemoteImagesFilters,
): Promise<RemoteImagesResult> {
  const params = new URLSearchParams();
  if (filters.query?.trim()) {
    params.set('query', filters.query.trim());
  }
  if (filters.arch) {
    params.set('arch', filters.arch);
  }
  if (filters.type) {
    params.set('type', filters.type);
  }
  const search = params.toString();
  return apiRequest<RemoteImagesResult>(
    `/image-registries/${encodeURIComponent(name)}/images${search ? `?${search}` : ''}`,
  );
}
