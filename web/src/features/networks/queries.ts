import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';

import { createNetwork, deleteNetwork, fetchNetworks } from './api';

export function useNetworks(project: string) {
  return useQuery({
    queryKey: queryKeys.networks.list(project),
    queryFn: () => fetchNetworks(project),
  });
}

export function useCreateNetwork(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof createNetwork>[1]) => createNetwork(project, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'networks'] }),
  });
}

export function useDeleteNetwork(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => deleteNetwork(project, name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'networks'] }),
  });
}
