import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';

import { createProfile, deleteProfile, fetchProfile, fetchProfiles, updateProfile } from './api';
import type { ConfigPayload as ProfilePayload } from '@/features/configForm/types';

export function useProfiles(project: string) {
  return useQuery({
    queryKey: queryKeys.profiles.list(project),
    queryFn: () => fetchProfiles(project),
  });
}

export function useProfile(project: string, name?: string) {
  return useQuery({
    queryKey: queryKeys.profiles.detail(project, name ?? ''),
    queryFn: () => fetchProfile(project, name ?? ''),
    enabled: Boolean(name),
  });
}

export function useCreateProfile(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ProfilePayload) => createProfile(project, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'profiles'] }),
  });
}

export function useUpdateProfile(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; payload: ProfilePayload }) =>
      updateProfile(project, input.name, input.payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'profiles'] }),
  });
}

export function useDeleteProfile(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => deleteProfile(project, name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'profiles'] }),
  });
}
