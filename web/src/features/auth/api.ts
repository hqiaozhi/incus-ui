import { apiRequest } from '@/lib/http';
import type { AppUser, UserResponse } from '@/shared/types/app';

export async function loginRequest(username: string, password: string): Promise<AppUser> {
  const response = await apiRequest<UserResponse>('/auth/login', {
    method: 'POST',
    body: { username, password },
  });
  return response.user;
}

export async function fetchCurrentUser(): Promise<AppUser> {
  const response = await apiRequest<UserResponse>('/auth/me');
  return response.user;
}

export async function logoutRequest(): Promise<void> {
  await apiRequest('/auth/logout', { method: 'POST' });
}

export async function changePasswordRequest(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  await apiRequest('/auth/change-password', {
    method: 'POST',
    body: { current_password: currentPassword, new_password: newPassword },
  });
}
