import { App as AntdApp, ConfigProvider } from 'antd';
import enUS from 'antd/locale/en_US';
import zhCN from 'antd/locale/zh_CN';
import { useMemo, type PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';

import { buildTheme } from './theme';
import { useTheme } from './themeContext';

export function AntdProvider({ children }: PropsWithChildren) {
  const { mode } = useTheme();
  const { i18n } = useTranslation();
  const themeConfig = useMemo(() => buildTheme(mode), [mode]);
  const locale = i18n.language === 'en-US' ? enUS : zhCN;

  return (
    <ConfigProvider locale={locale} theme={themeConfig}>
      <AntdApp>{children}</AntdApp>
    </ConfigProvider>
  );
}
