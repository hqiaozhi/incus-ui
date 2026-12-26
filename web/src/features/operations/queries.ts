import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';

import { cancelOperation, fetchOperations } from './api';

export function useOperations(project: string, refetchInterval?: number | false) {
  return useQuery({
    queryKey: queryKeys.operations.list(project),
    queryFn: () => fetchOperations(project),
    refetchInterval,
  });
}

export function useCancelOperation(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => cancelOperation(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.operations.list(project) }),
  });
}
