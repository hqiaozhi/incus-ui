import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';
import type { LxdInstanceAction } from '@/shared/types/instance';

import {
  createInstance,
  createSnapshot,
  deleteInstance,
  deleteSnapshot,
  fetchInstance,
  fetchInstances,
  fetchSnapshots,
  instanceAction,
  type CreateInstanceInput,
} from './api';

function refreshInstances(queryClient: ReturnType<typeof useQueryClient>) {
  return queryClient.invalidateQueries({ queryKey: ['incus', 'instances'] });
}

export function useInstances(project: string) {
  return useQuery({
    queryKey: queryKeys.instances.list(project),
    queryFn: () => fetchInstances(project),
    refetchInterval: 20_000,
  });
}

export function useInstance(project: string, name?: string) {
  return useQuery({
    queryKey: queryKeys.instances.detail(project, name ?? ''),
    queryFn: () => fetchInstance(project, name ?? ''),
    enabled: Boolean(name),
    refetchInterval: 15_000,
  });
}

export function useSnapshots(project: string, name?: string) {
  return useQuery({
    queryKey: queryKeys.instances.snapshots(project, name ?? ''),
    queryFn: () => fetchSnapshots(project, name ?? ''),
    enabled: Boolean(name),
  });
}

export function useInstanceAction(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { name: string; action: LxdInstanceAction }) =>
      instanceAction(project, params.name, params.action),
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useCreateInstance(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: { input: CreateInstanceInput; startAfter: boolean }) => {
      await createInstance(project, params.input);
      if (params.startAfter) {
        await instanceAction(project, params.input.name, 'start');
      }
    },
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useDeleteInstance(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => deleteInstance(project, name),
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useCreateSnapshot(project: string, instanceName: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { name: string; stateful: boolean }) =>
      createSnapshot(project, instanceName, params.name, params.stateful),
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useDeleteSnapshot(project: string, instanceName: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (snapshotName: string) => deleteSnapshot(project, instanceName, snapshotName),
    onSuccess: () => refreshInstances(queryClient),
  });
}
