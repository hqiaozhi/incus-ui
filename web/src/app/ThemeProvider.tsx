import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { readStorage, writeStorage } from '@/lib/storage';
import { THEME_STORAGE_KEY } from '@/shared/constants';

import type { ThemeMode } from './theme';
import { ThemeContext, type ThemeContextValue } from './themeContext';

function resolveInitialMode(): ThemeMode {
  const stored = readStorage(THEME_STORAGE_KEY);
  if (stored === 'light' || stored === 'dark') {
    return stored;
  }
  if (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

export function ThemeProvider({ children }: PropsWithChildren) {
  const [mode, setMode] = useState<ThemeMode>(resolveInitialMode);

  useEffect(() => {
    document.documentElement.dataset.theme = mode;
    writeStorage(THEME_STORAGE_KEY, mode);
  }, [mode]);

  const toggle = useCallback(() => {
    setMode((previous) => (previous === 'dark' ? 'light' : 'dark'));
  }, []);

  const value = useMemo<ThemeContextValue>(() => ({ mode, toggle }), [mode, toggle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
