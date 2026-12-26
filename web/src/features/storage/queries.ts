import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';

import {
  createBucket,
  createBucketKey,
  createStoragePool,
  createVolume,
  createVolumeSnapshot,
  deleteBucket,
  deleteBucketKey,
  deleteStoragePool,
  deleteVolume,
  deleteVolumeSnapshot,
  fetchAllBuckets,
  fetchBucketKeys,
  fetchStoragePool,
  fetchStoragePoolResources,
  fetchStoragePools,
  renameVolumeSnapshot,
  restoreVolumeSnapshot,
  updateBucket,
  updateStoragePool,
  updateVolume,
  fetchVolumeSnapshots,
  fetchVolumes,
  type CreateBucketInput,
  type CreateBucketKeyInput,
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

export function useStoragePoolResources(project: string, pool?: string) {
  return useQuery({
    queryKey: queryKeys.storage.poolResources(project, pool ?? ''),
    queryFn: () => fetchStoragePoolResources(project, pool ?? ''),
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

export function useBuckets(project: string) {
  return useQuery({
    queryKey: queryKeys.storage.buckets(project),
    queryFn: () => fetchAllBuckets(project),
  });
}

export function useCreateBucket(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateBucketInput) => createBucket(project, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'storage', 'buckets'] }),
  });
}

export function useDeleteBucket(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { pool: string; bucket: string }) =>
      deleteBucket(project, params.pool, params.bucket),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'storage', 'buckets'] }),
  });
}

export function useBucketKeys(project: string, bucket: { pool: string; name: string } | null) {
  return useQuery({
    queryKey: queryKeys.storage.bucketKeys(project, bucket?.pool ?? '', bucket?.name ?? ''),
    queryFn: () => fetchBucketKeys(project, bucket?.pool ?? '', bucket?.name ?? ''),
    enabled: Boolean(bucket),
  });
}

export function useCreateBucketKey(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { pool: string; bucket: string; input: CreateBucketKeyInput }) =>
      createBucketKey(project, params.pool, params.bucket, params.input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['incus', 'storage', 'bucketKeys'] }),
  });
}

export function useDeleteBucketKey(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { pool: string; bucket: string; key: string }) =>
      deleteBucketKey(project, params.pool, params.bucket, params.key),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['incus', 'storage', 'bucketKeys'] }),
  });
}

export function useVolumeSnapshots(project: string, pool: string, volume: string) {
  return useQuery({
    queryKey: queryKeys.storage.volumeSnapshots(project, pool, volume),
    queryFn: () => fetchVolumeSnapshots(project, pool, volume),
    enabled: Boolean(pool && volume),
  });
}

export function useCreateVolumeSnapshot(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { pool: string; volume: string; name: string }) =>
      createVolumeSnapshot(project, params.pool, params.volume, params.name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'storage'] }),
  });
}

export function useDeleteVolumeSnapshot(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { pool: string; volume: string; snapshotName: string }) =>
      deleteVolumeSnapshot(project, params.pool, params.volume, params.snapshotName),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'storage'] }),
  });
}

export function useUpdateVolume(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      pool: string;
      name: string;
      config?: Record<string, string | number | boolean | undefined>;
      description?: string;
      size?: string;
    }) =>
      updateVolume(project, params.pool, params.name, params.config, {
        description: params.description,
        size: params.size,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'storage'] }),
  });
}

export function useRestoreVolumeSnapshot(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { pool: string; volume: string; snapshotName: string }) =>
      restoreVolumeSnapshot(project, params.pool, params.volume, params.snapshotName),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'storage'] }),
  });
}

export function useRenameVolumeSnapshot(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { pool: string; volume: string; snapshotName: string; newName: string }) =>
      renameVolumeSnapshot(
        project,
        params.pool,
        params.volume,
        params.snapshotName,
        params.newName,
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'storage'] }),
  });
}

export function useUpdateStoragePool() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { name: string; input: Parameters<typeof updateStoragePool>[1] }) =>
      updateStoragePool(params.name, params.input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'storage'] }),
  });
}

export function useUpdateBucket(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      pool: string;
      bucket: string;
      input: Parameters<typeof updateBucket>[3];
    }) => updateBucket(project, params.pool, params.bucket, params.input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'storage'] }),
  });
}
