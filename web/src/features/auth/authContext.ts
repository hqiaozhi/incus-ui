import { createContext, useContext } from 'react';

import type { AppUser } from '@/shared/types/app';

export interface AuthContextValue {
  user: AppUser | null;
  isLoading: boolean;
  login: (
    username: string,
    password: string,
    captchaId: string,
    captchaCode: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
