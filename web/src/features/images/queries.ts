import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';

import { deleteImage, fetchImages, pullImage } from './api';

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
