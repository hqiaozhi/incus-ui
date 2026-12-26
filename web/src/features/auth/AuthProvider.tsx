import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, type PropsWithChildren } from 'react';

import { ApiError, UNAUTHORIZED_EVENT } from '@/lib/http';
import { queryKeys } from '@/lib/queryKeys';
import type { AppUser } from '@/shared/types/app';

import { fetchCurrentUser, loginRequest, logoutRequest } from './api';
import { AuthContext, type AuthContextValue } from './authContext';

export function AuthProvider({ children }: PropsWithChildren) {
  const queryClient = useQueryClient();

  const meQuery = useQuery<AppUser | null>({
    queryKey: queryKeys.auth.me,
    queryFn: async () => {
      try {
        return await fetchCurrentUser();
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          return null;
        }
        throw error;
      }
    },
    retry: false,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    const handleUnauthorized = () => {
      queryClient.setQueryData(queryKeys.auth.me, null);
    };
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, [queryClient]);

  const login = useCallback(
    async (username: string, password: string, captchaId: string, captchaCode: string) => {
      const user = await loginRequest(username, password, captchaId, captchaCode);
      queryClient.setQueryData(queryKeys.auth.me, user);
      void queryClient.invalidateQueries({ queryKey: ['incus'] });
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      queryClient.setQueryData(queryKeys.auth.me, null);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'auth' });
    }
  }, [queryClient]);

  const refresh = useCallback(async () => {
    await meQuery.refetch();
  }, [meQuery]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: meQuery.data ?? null,
      isLoading: meQuery.isLoading,
      login,
      logout,
      refresh,
    }),
    [meQuery.data, meQuery.isLoading, login, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
