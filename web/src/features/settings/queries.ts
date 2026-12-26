import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';
import type { UpdateBackendPayload } from '@/shared/types/app';

import { fetchBackendSettings, testBackendConnection, updateBackendSettings } from './api';

export function useBackendSettings() {
  return useQuery({
    queryKey: queryKeys.settings.backend,
    queryFn: fetchBackendSettings,
  });
}

export function useUpdateBackendSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateBackendPayload) => updateBackendSettings(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
      void queryClient.invalidateQueries({ queryKey: ['system'] });
      void queryClient.invalidateQueries({ queryKey: ['incus'] });
    },
  });
}

export function useTestBackendConnection() {
  return useMutation({
    mutationFn: testBackendConnection,
  });
}
