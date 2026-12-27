import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';
import type {
  BackendProfilePayload,
  UpdateImageSettingsPayload,
  UpdateSecuritySettingsPayload,
} from '@/shared/types/app';

import {
  activateBackendProfile,
  createBackendProfile,
  deleteBackendProfile,
  fetchBackendProfileCertificates,
  fetchBackendProfiles,
  fetchImageSettings,
  fetchSecuritySettings,
  testBackendProfile,
  updateBackendProfile,
  updateImageSettings,
  updateSecuritySettings,
} from './api';

function invalidateBackendQueries(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ['settings'] });
  void queryClient.invalidateQueries({ queryKey: ['system'] });
  void queryClient.invalidateQueries({ queryKey: ['incus'] });
}

export function useBackendProfiles(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKeys.settings.backends,
    queryFn: fetchBackendProfiles,
    enabled: options?.enabled ?? true,
  });
}

export function useCreateBackendProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: BackendProfilePayload) => createBackendProfile(payload),
    onSuccess: () => invalidateBackendQueries(queryClient),
  });
}

export function useUpdateBackendProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: BackendProfilePayload }) =>
      updateBackendProfile(id, payload),
    onSuccess: (_data, variables) => {
      invalidateBackendQueries(queryClient);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.settings.backendCertificates(variables.id),
      });
    },
  });
}

export function useDeleteBackendProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteBackendProfile(id),
    onSuccess: () => invalidateBackendQueries(queryClient),
  });
}

export function useActivateBackendProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => activateBackendProfile(id),
    onSuccess: () => invalidateBackendQueries(queryClient),
  });
}

export function useTestBackendProfile() {
  return useMutation({
    mutationFn: (id: string) => testBackendProfile(id),
  });
}

export function useBackendProfileCertificates(id: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.settings.backendCertificates(id ?? ''),
    queryFn: () => fetchBackendProfileCertificates(id ?? ''),
    enabled: enabled && Boolean(id),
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

export function useSecuritySettings(enabled = true) {
  return useQuery({
    queryKey: queryKeys.settings.security,
    queryFn: fetchSecuritySettings,
    enabled,
  });
}

export function useUpdateSecuritySettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateSecuritySettingsPayload) => updateSecuritySettings(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.security });
      void queryClient.invalidateQueries({ queryKey: queryKeys.system.info });
    },
  });
}
