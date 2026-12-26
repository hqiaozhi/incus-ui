import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';

import { fetchResources, fetchServerInfo, fetchSystemInfo, updateServerConfig } from './api';

export function useServerInfo() {
  return useQuery({
    queryKey: queryKeys.server.info,
    queryFn: fetchServerInfo,
    staleTime: 60_000,
  });
}

export function useResources() {
  return useQuery({
    queryKey: queryKeys.server.resources,
    queryFn: fetchResources,
    staleTime: 60_000,
  });
}

export function useSystemInfo() {
  return useQuery({
    queryKey: queryKeys.system.info,
    queryFn: fetchSystemInfo,
    staleTime: 60_000,
  });
}

export function useUpdateServerConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (config: Record<string, string>) => updateServerConfig(config),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'server'] }),
  });
}
