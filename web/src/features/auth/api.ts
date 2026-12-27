import { apiRequest } from '@/lib/http';
import type { AppUser, UserResponse } from '@/shared/types/app';

export interface CaptchaChallenge {
  captcha_id: string;
  image: string;
  expires_in: number;
}

export interface CaptchaVerification {
  captcha_token: string;
  expires_in: number;
}

export async function fetchCaptcha(): Promise<CaptchaChallenge> {
  return apiRequest<CaptchaChallenge>('/auth/captcha');
}

export async function verifyCaptcha(
  captchaId: string,
  captchaCode: string,
): Promise<CaptchaVerification> {
  return apiRequest<CaptchaVerification>('/auth/captcha/verify', {
    method: 'POST',
    body: { captcha_id: captchaId, captcha_code: captchaCode },
  });
}

export async function loginRequest(
  username: string,
  password: string,
  captchaToken: string,
): Promise<AppUser> {
  const response = await apiRequest<UserResponse>('/auth/login', {
    method: 'POST',
    body: {
      username,
      password,
      captcha_token: captchaToken,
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
