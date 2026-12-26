import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';

import {
  createImageAlias,
  deleteImage,
  deleteImageAlias,
  deleteIsoVolume,
  fetchImageAliases,
  fetchImages,
  fetchIsoVolumes,
  importImage,
  pullImage,
  renameImageAlias,
  startPullImage,
  updateImage,
  uploadIso,
  type CreateImageAliasInput,
  type ImportImageInput,
  type RenameImageAliasInput,
  type UpdateImageInput,
  type UploadIsoInput,
  type UploadProgressHandler,
} from './api';
import {
  createRegistry,
  deleteRegistry,
  fetchRegistries,
  fetchRegistryImages,
  type CreateRegistryInput,
  type RemoteImagesFilters,
} from './registries';

export function useImages(project: string) {
  return useQuery({
    queryKey: queryKeys.images.list(project),
    queryFn: () => fetchImages(project),
  });
}

export function useDeleteImage(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fingerprint: string) => deleteImage(project, fingerprint),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'images'] }),
  });
}

export function usePullImage(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      server: string;
      alias: string;
      imageType?: 'container' | 'virtual-machine';
    }) => pullImage(project, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['incus', 'images'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.operations.list(project) });
    },
  });
}

export function useStartPullImage(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      server: string;
      alias: string;
      imageType?: 'container' | 'virtual-machine';
    }) => startPullImage(project, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['incus', 'images'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.operations.list(project) });
    },
  });
}

export function useImportImage(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { input: ImportImageInput; onProgress?: UploadProgressHandler }) =>
      importImage(project, variables.input, variables.onProgress),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'images'] }),
  });
}

export function useImageAliases(project: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.images.aliases(project),
    queryFn: () => fetchImageAliases(project),
    enabled,
  });
}

export function useCreateImageAlias(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateImageAliasInput) => createImageAlias(project, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'images'] }),
  });
}

export function useDeleteImageAlias(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => deleteImageAlias(project, name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'images'] }),
  });
}

export function useIsoVolumes(project: string) {
  return useQuery({
    queryKey: queryKeys.images.isos(project),
    queryFn: () => fetchIsoVolumes(project),
  });
}

export function useUploadIso(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { input: UploadIsoInput; onProgress?: UploadProgressHandler }) =>
      uploadIso(project, variables.input, variables.onProgress),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['incus', 'images'] });
      void queryClient.invalidateQueries({ queryKey: ['incus', 'storage'] });
    },
  });
}

export function useDeleteIso(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { pool: string; name: string }) =>
      deleteIsoVolume(project, variables.pool, variables.name),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['incus', 'images'] });
      void queryClient.invalidateQueries({ queryKey: ['incus', 'storage'] });
    },
  });
}

export function useRegistries() {
  return useQuery({
    queryKey: queryKeys.imageRegistries.list,
    queryFn: fetchRegistries,
  });
}

export function useCreateRegistry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateRegistryInput) => createRegistry(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.imageRegistries.list }),
  });
}

export function useDeleteRegistry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => deleteRegistry(name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['imageRegistries'] }),
  });
}

export function useRegistryImages(name: string | null, filters: RemoteImagesFilters) {
  return useQuery({
    queryKey: queryKeys.imageRegistries.images(name ?? '', filters),
    queryFn: () => fetchRegistryImages(name ?? '', filters),
    enabled: Boolean(name),
    retry: false,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
}

export function useUpdateImage(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      fingerprint: string;
      image: { properties?: Record<string, string>; expires_at?: string; profiles?: string[] };
      input: UpdateImageInput;
    }) => updateImage(project, params.fingerprint, params.image, params.input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'images'] }),
  });
}

export function useRenameImageAlias(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { oldName: string; input: RenameImageAliasInput }) =>
      renameImageAlias(project, params.oldName, params.input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'images'] }),
  });
}
