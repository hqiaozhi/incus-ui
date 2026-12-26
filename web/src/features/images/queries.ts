import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';

import {
  createImageAlias,
  deleteImage,
  deleteImageAlias,
  fetchImageAliases,
  fetchImages,
  pullImage,
  type CreateImageAliasInput,
} from './api';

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
    mutationFn: (input: { server: string; alias: string }) => pullImage(project, input),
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
