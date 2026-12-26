import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type { LxdProject, ProjectState } from '@/shared/types/project';

export interface ProjectFeatures {
  images: boolean;
  profiles: boolean;
  storageVolumes: boolean;
  networks: boolean;
}

export interface CreateProjectInput {
  name: string;
  description: string;
  features: ProjectFeatures;
}

export async function fetchProjects(): Promise<LxdProject[]> {
  const response = await incusRequest<LxdProject[]>('/1.0/projects', { params: { recursion: 1 } });
  return response.metadata ?? [];
}

export async function fetchProject(name: string): Promise<LxdProject> {
  const response = await incusRequest<LxdProject>(`/1.0/projects/${encodeURIComponent(name)}`);
  return response.metadata;
}

export async function createProject(input: CreateProjectInput): Promise<void> {
  const response = await incusRequest('/1.0/projects', {
    method: 'POST',
    body: {
      name: input.name,
      description: input.description,
      config: {
        'features.images': String(input.features.images),
        'features.profiles': String(input.features.profiles),
        'features.storage.volumes': String(input.features.storageVolumes),
        'features.networks': String(input.features.networks),
      },
    },
  });
  await settleOperation(response);
}

export async function deleteProject(name: string): Promise<void> {
  const response = await incusRequest(`/1.0/projects/${encodeURIComponent(name)}`, {
    method: 'DELETE',
  });
  await settleOperation(response);
}

export async function fetchProjectState(name: string): Promise<ProjectState> {
  const response = await incusRequest<ProjectState>(
    `/1.0/projects/${encodeURIComponent(name)}/state`,
  );
  return response.metadata;
}
