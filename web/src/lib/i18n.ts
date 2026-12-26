import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import enUS from '@/locales/en-US.json';
import zhCN from '@/locales/zh-CN.json';
import { LANGUAGE_STORAGE_KEY } from '@/shared/constants';

import { readStorage, writeStorage } from './storage';

export type AppLanguage = 'zh-CN' | 'en-US';

export const SUPPORTED_LANGUAGES: AppLanguage[] = ['zh-CN', 'en-US'];

export function resolveInitialLanguage(): AppLanguage {
  const stored = readStorage(LANGUAGE_STORAGE_KEY);
  return stored === 'en-US' ? 'en-US' : 'zh-CN';
}

export function persistLanguage(language: AppLanguage): void {
  writeStorage(LANGUAGE_STORAGE_KEY, language);
  document.documentElement.lang = language;
}

const initialLanguage = resolveInitialLanguage();
document.documentElement.lang = initialLanguage;

void i18n.use(initReactI18next).init({
  resources: {
    'zh-CN': { translation: zhCN },
    'en-US': { translation: enUS },
  },
  lng: initialLanguage,
  fallbackLng: 'zh-CN',
  supportedLngs: SUPPORTED_LANGUAGES,
  interpolation: { escapeValue: false },
});

export default i18n;
