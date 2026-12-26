import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';

import { acknowledgeWarning, fetchWarnings } from './api';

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
    mutationFn: (uuid: string) => acknowledgeWarning(project, uuid),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'warnings'] }),
  });
}
