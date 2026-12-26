import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';
import type { UpdateBackendPayload, UpdateImageSettingsPayload } from '@/shared/types/app';

import {
  fetchBackendSettings,
  fetchImageSettings,
  testBackendConnection,
  updateBackendSettings,
  updateImageSettings,
} from './api';

export function useBackendSettings(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.settings.backend,
    queryFn: fetchBackendSettings,
    enabled: options?.enabled ?? true,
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

export function useImageSettings() {
  return useQuery({
    queryKey: queryKeys.settings.images,
    queryFn: fetchImageSettings,
  });
}

export function useUpdateImageSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateImageSettingsPayload) => updateImageSettings(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.images });
    },
  });
}
