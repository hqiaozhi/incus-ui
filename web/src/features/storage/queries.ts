import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';

import {
  createStoragePool,
  createVolume,
  deleteStoragePool,
  deleteVolume,
  fetchStoragePool,
  fetchStoragePools,
  fetchVolumes,
  type CreatePoolInput,
  type CreateVolumeInput,
} from './api';

export function useStoragePools(project: string) {
  return useQuery({
    queryKey: queryKeys.storage.pools(project),
    queryFn: () => fetchStoragePools(project),
  });
}

export function useStoragePool(project: string, pool?: string) {
  return useQuery({
    queryKey: queryKeys.storage.pool(project, pool ?? ''),
    queryFn: () => fetchStoragePool(project, pool ?? ''),
    enabled: Boolean(pool),
  });
}

export function useVolumes(project: string, pool?: string) {
  return useQuery({
    queryKey: queryKeys.storage.volumes(project, pool ?? ''),
    queryFn: () => fetchVolumes(project, pool ?? ''),
    enabled: Boolean(pool),
  });
}

export function useCreateStoragePool() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePoolInput) => createStoragePool(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'storage'] }),
  });
}

export function useDeleteStoragePool() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => deleteStoragePool(name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'storage'] }),
  });
}

export function useCreateVolume(project: string, pool: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateVolumeInput) => createVolume(project, pool, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'storage'] }),
  });
}

export function useDeleteVolume(project: string, pool: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { type: string; name: string }) =>
      deleteVolume(project, pool, params.type, params.name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'storage'] }),
  });
}
