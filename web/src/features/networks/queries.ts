import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';

import {
  createNetwork,
  createNetworkAcl,
  deleteNetwork,
  deleteNetworkAcl,
  fetchNetworkAcls,
  fetchNetworkAllocations,
  fetchNetworks,
  updateNetwork,
  updateNetworkAcl,
} from './api';
import {
  createNetworkForward,
  deleteNetworkForward,
  fetchNetwork,
  fetchNetworkForwards,
  fetchNetworkLeases,
  fetchNetworkState,
  updateNetworkForward,
  type ForwardInput,
} from './detailApi';

export function useNetworks(project: string) {
  return useQuery({
    queryKey: queryKeys.networks.list(project),
    queryFn: () => fetchNetworks(project),
  });
}

export function useCreateNetwork(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof createNetwork>[1]) => createNetwork(project, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'networks'] }),
  });
}

export function useUpdateNetwork(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { name: string; input: Parameters<typeof updateNetwork>[2] }) =>
      updateNetwork(project, params.name, params.input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'networks'] }),
  });
}

export function useDeleteNetwork(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => deleteNetwork(project, name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'networks'] }),
  });
}

export function useNetworkAcls(project: string) {
  return useQuery({
    queryKey: queryKeys.networks.acls(project),
    queryFn: () => fetchNetworkAcls(project),
  });
}

export function useCreateNetworkAcl(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof createNetworkAcl>[1]) => createNetworkAcl(project, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'networks'] }),
  });
}

export function useUpdateNetworkAcl(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { name: string; input: Parameters<typeof updateNetworkAcl>[2] }) =>
      updateNetworkAcl(project, params.name, params.input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'networks'] }),
  });
}

export function useDeleteNetworkAcl(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => deleteNetworkAcl(project, name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'networks'] }),
  });
}

export function useNetworkAllocations(project: string) {
  return useQuery({
    queryKey: queryKeys.networks.allocations(project),
    queryFn: () => fetchNetworkAllocations(project),
  });
}

export function useNetwork(project: string, name?: string) {
  return useQuery({
    queryKey: queryKeys.networks.detail(project, name ?? ''),
    queryFn: () => fetchNetwork(project, name ?? ''),
    enabled: Boolean(name),
  });
}

export function useNetworkState(project: string, name?: string) {
  return useQuery({
    queryKey: queryKeys.networks.state(project, name ?? ''),
    queryFn: () => fetchNetworkState(project, name ?? ''),
    enabled: Boolean(name),
  });
}

export function useNetworkForwards(project: string, name?: string) {
  return useQuery({
    queryKey: queryKeys.networks.forwards(project, name ?? ''),
    queryFn: () => fetchNetworkForwards(project, name ?? ''),
    enabled: Boolean(name),
  });
}

export function useNetworkLeases(project: string, name?: string) {
  return useQuery({
    queryKey: queryKeys.networks.leases(project, name ?? ''),
    queryFn: () => fetchNetworkLeases(project, name ?? ''),
    enabled: Boolean(name),
    refetchInterval: 30_000,
  });
}

export function useCreateNetworkForward(project: string, name: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ForwardInput) => createNetworkForward(project, name, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'networks'] }),
  });
}

export function useUpdateNetworkForward(project: string, name: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { listenAddress: string; input: Omit<ForwardInput, 'listenAddress'> }) =>
      updateNetworkForward(project, name, params.listenAddress, params.input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'networks'] }),
  });
}

export function useDeleteNetworkForward(project: string, name: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (listenAddress: string) => deleteNetworkForward(project, name, listenAddress),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'networks'] }),
  });
}
