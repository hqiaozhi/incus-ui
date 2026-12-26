import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';

import { createIntegration, deleteIntegration, fetchIntegrations } from './integrationsApi';
import {
  createZone,
  createZoneRecord,
  deleteZone,
  deleteZoneRecord,
  fetchZoneRecords,
  fetchZones,
  type CreateZoneInput,
  type CreateZoneRecordInput,
} from './zonesApi';

export function useZones(project: string) {
  return useQuery({
    queryKey: queryKeys.networks.zones(project),
    queryFn: () => fetchZones(project),
  });
}

export function useCreateZone(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateZoneInput) => createZone(project, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'networks', 'zones'] }),
  });
}

export function useDeleteZone(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => deleteZone(project, name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'networks', 'zones'] }),
  });
}

export function useZoneRecords(project: string, zone?: string) {
  return useQuery({
    queryKey: queryKeys.networks.zoneRecords(project, zone ?? ''),
    queryFn: () => fetchZoneRecords(project, zone ?? ''),
    enabled: Boolean(zone),
  });
}

export function useCreateZoneRecord(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateZoneRecordInput) => createZoneRecord(project, input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['incus', 'networks', 'zoneRecords'] }),
  });
}

export function useDeleteZoneRecord(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { zone: string; recordName: string }) =>
      deleteZoneRecord(project, params.zone, params.recordName),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['incus', 'networks', 'zoneRecords'] }),
  });
}

export function useIntegrations() {
  return useQuery({
    queryKey: queryKeys.networks.integrations(),
    queryFn: fetchIntegrations,
  });
}

export function useCreateIntegration() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createIntegration,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['incus', 'networks', 'integrations'] }),
  });
}

export function useDeleteIntegration() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteIntegration,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['incus', 'networks', 'integrations'] }),
  });
}
