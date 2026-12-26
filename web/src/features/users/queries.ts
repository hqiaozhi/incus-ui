import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/queryKeys';
import type { CreateUserPayload, UpdateUserPayload } from '@/shared/types/app';

import { createUser, deleteUser, fetchUsers, updateUser } from './api';

export function useUsers(enabled = true) {
  return useQuery({
    queryKey: queryKeys.users.list,
    queryFn: fetchUsers,
    enabled,
  });
}

function useInvalidateUsers() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['users'] });
}

export function useCreateUser() {
  const invalidate = useInvalidateUsers();
  return useMutation({
    mutationFn: (payload: CreateUserPayload) => createUser(payload),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateUser() {
  const invalidate = useInvalidateUsers();
  return useMutation({
    mutationFn: (params: { id: number; payload: UpdateUserPayload }) =>
      updateUser(params.id, params.payload),
    onSuccess: () => invalidate(),
  });
}

export function useDeleteUser() {
  const invalidate = useInvalidateUsers();
  return useMutation({
    mutationFn: (id: number) => deleteUser(id),
    onSuccess: () => invalidate(),
  });
}
