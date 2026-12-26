import { apiRequest } from '@/lib/http';
import type {
  AppUser,
  CreateUserPayload,
  UpdateUserPayload,
  UserListResponse,
  UserResponse,
} from '@/shared/types/app';

export async function fetchUsers(): Promise<AppUser[]> {
  const response = await apiRequest<UserListResponse>('/users');
  return response.users ?? [];
}

export async function createUser(payload: CreateUserPayload): Promise<AppUser> {
  const response = await apiRequest<UserResponse>('/users', { method: 'POST', body: payload });
  return response.user;
}

export async function updateUser(id: number, payload: UpdateUserPayload): Promise<AppUser> {
  const response = await apiRequest<UserResponse>(`/users/${id}`, {
    method: 'PUT',
    body: payload,
  });
  return response.user;
}

export async function deleteUser(id: number): Promise<void> {
  await apiRequest(`/users/${id}`, { method: 'DELETE' });
}
