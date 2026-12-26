import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';

import { deleteWarning, fetchWarnings, updateWarningStatus } from './api';

export function useWarnings(project: string) {
  return useQuery({
    queryKey: queryKeys.warnings.list(project),
    queryFn: () => fetchWarnings(project),
    refetchInterval: 30_000,
  });
}

export function useAcknowledgeWarning(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (uuid: string) => updateWarningStatus(project, uuid, 'acknowledged'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'warnings'] }),
  });
}

export function useResolveWarning(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (uuid: string) => updateWarningStatus(project, uuid, 'resolved'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'warnings'] }),
  });
}

export function useDeleteWarning(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (uuid: string) => deleteWarning(project, uuid),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'warnings'] }),
  });
}
