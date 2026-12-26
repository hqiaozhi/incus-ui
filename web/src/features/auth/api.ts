import { apiRequest } from '@/lib/http';
import type { AppUser, UserResponse } from '@/shared/types/app';

export interface CaptchaChallenge {
  captcha_id: string;
  image: string;
  expires_in: number;
}

export async function fetchCaptcha(): Promise<CaptchaChallenge> {
  return apiRequest<CaptchaChallenge>('/auth/captcha');
}

export async function loginRequest(
  username: string,
  password: string,
  captchaId: string,
  captchaCode: string,
): Promise<AppUser> {
  const response = await apiRequest<UserResponse>('/auth/login', {
    method: 'POST',
    body: {
      username,
      password,
      captcha_id: captchaId,
      captcha_code: captchaCode,
    },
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
