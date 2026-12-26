import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type { LxdProject, ProjectState } from '@/shared/types/project';

export interface CreateProjectInput {
  name: string;
  description: string;
  config: Record<string, string>;
}

export interface UpdateProjectInput {
  description: string;
  config: Record<string, string>;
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
    body: input,
  });
  await settleOperation(response);
}

export async function updateProject(name: string, input: UpdateProjectInput): Promise<void> {
  const response = await incusRequest(`/1.0/projects/${encodeURIComponent(name)}`, {
    method: 'PUT',
    body: { name, ...input },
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
