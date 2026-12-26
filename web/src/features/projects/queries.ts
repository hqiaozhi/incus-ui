import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';

import {
  createProject,
  deleteProject,
  fetchProject,
  fetchProjectState,
  fetchProjects,
  updateProject,
  type UpdateProjectInput,
} from './api';

export function useProjects(enabled = true) {
  return useQuery({
    queryKey: queryKeys.projects.list,
    queryFn: fetchProjects,
    enabled,
    staleTime: 30_000,
  });
}

export function useProject(name?: string) {
  return useQuery({
    queryKey: queryKeys.projects.detail(name ?? ''),
    queryFn: () => fetchProject(name ?? ''),
    enabled: Boolean(name),
    staleTime: 15_000,
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createProject,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'projects'] }),
  });
}

export function useUpdateProject(name: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateProjectInput) => updateProject(name, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'projects'] }),
  });
}

export function useProjectState(name?: string) {
  return useQuery({
    queryKey: queryKeys.projects.state(name ?? ''),
    queryFn: () => fetchProjectState(name ?? ''),
    enabled: Boolean(name),
  });
}

export function useDeleteProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteProject,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'projects'] }),
  });
}
