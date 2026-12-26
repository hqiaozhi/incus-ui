import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';

import {
  createClusterGroup,
  deleteClusterGroup,
  fetchClusterGroups,
  fetchClusterInfo,
  fetchClusterMembers,
  type CreateClusterGroupInput,
} from './api';

export function useClusterInfo(enabled = true) {
  return useQuery({
    queryKey: queryKeys.cluster.info,
    queryFn: fetchClusterInfo,
    enabled,
  });
}

export function useClusterMembers(enabled = true) {
  return useQuery({
    queryKey: queryKeys.cluster.members,
    queryFn: fetchClusterMembers,
    enabled,
    retry: false,
  });
}

export function useClusterGroups(enabled = true) {
  return useQuery({
    queryKey: queryKeys.cluster.groups,
    queryFn: fetchClusterGroups,
    enabled,
    retry: false,
  });
}

export function useCreateClusterGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateClusterGroupInput) => createClusterGroup(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'cluster'] }),
  });
}

export function useDeleteClusterGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => deleteClusterGroup(name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'cluster'] }),
  });
}
