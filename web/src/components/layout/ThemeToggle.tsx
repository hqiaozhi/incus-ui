import { MoonOutlined, SunOutlined } from '@ant-design/icons';
import { Button, Tooltip } from 'antd';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/app/themeContext';

export function ThemeToggle() {
  const { t } = useTranslation();
  const { mode, toggle } = useTheme();

  return (
    <Tooltip title={mode === 'dark' ? t('theme.light') : t('theme.dark')}>
      <Button
        type="text"
        icon={mode === 'dark' ? <SunOutlined /> : <MoonOutlined />}
        onClick={toggle}
        aria-label={t('theme.toggle')}
      />
    </Tooltip>
  );
}
