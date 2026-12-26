import { MenuOutlined } from '@ant-design/icons';
import { Button, Layout } from 'antd';
import { useTranslation } from 'react-i18next';

import { LanguageSwitch } from './LanguageSwitch';
import { ProjectSelector } from './ProjectSelector';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';

interface TopBarProps {
  onOpenNav?: () => void;
}

export function TopBar({ onOpenNav }: TopBarProps) {
  const { t } = useTranslation();

  return (
    <Layout.Header className="app-topbar">
      {onOpenNav ? (
        <Button
          type="text"
          icon={<MenuOutlined />}
          onClick={onOpenNav}
          aria-label={t('nav.menu')}
        />
      ) : null}
      <span className="topbar-title">{t('common.appName')}</span>
      <div className="topbar-spacer" />
      <ProjectSelector />
      <LanguageSwitch />
      <ThemeToggle />
      <UserMenu />
    </Layout.Header>
  );
}
