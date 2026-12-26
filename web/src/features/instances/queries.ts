import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';
import type { LxdInstanceAction } from '@/shared/types/instance';

import {
  copyInstance,
  createBackup,
  createInstance,
  createSnapshot,
  deleteBackup,
  deleteInstance,
  deleteSnapshot,
  fetchBackups,
  fetchInstance,
  fetchInstanceLog,
  fetchInstanceLogs,
  fetchInstances,
  fetchSnapshots,
  instanceAction,
  moveInstance,
  publishInstanceImage,
  rebuildInstance,
  renameBackup,
  renameSnapshot,
  restoreSnapshot,
  updateInstance,
  type CopyInstanceInput,
  type CreateBackupInput,
  type CreateInstanceInput,
  type MoveInstanceInput,
  type PublishInstanceImageInput,
  type UpdateInstanceInput,
} from './api';

function refreshInstances(queryClient: ReturnType<typeof useQueryClient>) {
  return queryClient.invalidateQueries({ queryKey: ['incus', 'instances'] });
}

export function useInstances(project: string) {
  return useQuery({
    queryKey: queryKeys.instances.list(project),
    queryFn: () => fetchInstances(project),
    refetchInterval: 20_000,
  });
}

export function useInstance(project: string, name?: string) {
  return useQuery({
    queryKey: queryKeys.instances.detail(project, name ?? ''),
    queryFn: () => fetchInstance(project, name ?? ''),
    enabled: Boolean(name),
    refetchInterval: 15_000,
  });
}

export function useSnapshots(project: string, name?: string) {
  return useQuery({
    queryKey: queryKeys.instances.snapshots(project, name ?? ''),
    queryFn: () => fetchSnapshots(project, name ?? ''),
    enabled: Boolean(name),
  });
}

export interface InstanceActionVariables {
  name: string;
  action: LxdInstanceAction;
  force?: boolean;
}

export function useInstanceAction(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: InstanceActionVariables) =>
      instanceAction(project, params.name, params.action, { force: params.force }),
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useCreateInstance(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: { input: CreateInstanceInput; startAfter: boolean }) => {
      await createInstance(project, params.input);
      if (params.startAfter) {
        await instanceAction(project, params.input.name, 'start');
      }
    },
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useUpdateInstance(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { name: string; payload: UpdateInstanceInput; etag?: string }) =>
      updateInstance(project, params.name, params.payload, params.etag),
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useCopyInstance(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { name: string; input: CopyInstanceInput }) =>
      copyInstance(project, params.name, params.input),
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useMoveInstance(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { name: string; input: MoveInstanceInput }) =>
      moveInstance(project, params.name, params.input),
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function usePublishInstanceImage(project: string, instanceName: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PublishInstanceImageInput) =>
      publishInstanceImage(project, instanceName, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incus', 'images'] }),
  });
}

export function useRebuildInstance(project: string, instanceName: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (source: { fingerprint: string }) =>
      rebuildInstance(project, instanceName, source),
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useDeleteInstance(project: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => deleteInstance(project, name),
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useCreateSnapshot(project: string, instanceName: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { name: string; stateful: boolean }) =>
      createSnapshot(project, instanceName, params.name, params.stateful),
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useDeleteSnapshot(project: string, instanceName: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (snapshotName: string) => deleteSnapshot(project, instanceName, snapshotName),
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useRestoreSnapshot(project: string, instanceName: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (snapshotName: string) => restoreSnapshot(project, instanceName, snapshotName),
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useRenameSnapshot(project: string, instanceName: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { snapshotName: string; newName: string }) =>
      renameSnapshot(project, instanceName, params.snapshotName, params.newName),
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useBackups(project: string, instanceName?: string) {
  return useQuery({
    queryKey: queryKeys.instances.backups(project, instanceName ?? ''),
    queryFn: () => fetchBackups(project, instanceName ?? ''),
    enabled: Boolean(instanceName),
  });
}

export function useCreateBackup(project: string, instanceName: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateBackupInput) => createBackup(project, instanceName, input),
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useDeleteBackup(project: string, instanceName: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (backupName: string) => deleteBackup(project, instanceName, backupName),
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useRenameBackup(project: string, instanceName: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { backupName: string; newName: string }) =>
      renameBackup(project, instanceName, params.backupName, params.newName),
    onSuccess: () => refreshInstances(queryClient),
  });
}

export function useInstanceLogs(project: string, instanceName?: string) {
  return useQuery({
    queryKey: queryKeys.instances.logs(project, instanceName ?? ''),
    queryFn: () => fetchInstanceLogs(project, instanceName ?? ''),
    enabled: Boolean(instanceName),
  });
}

export function useInstanceLog(project: string, instanceName: string, filename?: string) {
  return useQuery({
    queryKey: queryKeys.instances.log(project, instanceName, filename ?? ''),
    queryFn: () => fetchInstanceLog(project, instanceName, filename ?? ''),
    enabled: Boolean(instanceName && filename),
  });
}
