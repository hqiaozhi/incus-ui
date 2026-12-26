import { MenuFoldOutlined, MenuOutlined, MenuUnfoldOutlined } from '@ant-design/icons';
import { Button, Layout, Tooltip } from 'antd';
import { useTranslation } from 'react-i18next';

import { LanguageSwitch } from './LanguageSwitch';
import { ProjectSelector } from './ProjectSelector';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';

interface TopBarProps {
  collapsed?: boolean;
  onOpenNav?: () => void;
  onToggleSidebar?: () => void;
}

export function TopBar({ collapsed = false, onOpenNav, onToggleSidebar }: TopBarProps) {
  const { t } = useTranslation();
  const toggleLabel = collapsed ? t('nav.expand') : t('nav.collapse');

  return (
    <Layout.Header className="app-topbar">
      {onOpenNav ? (
        <Button
          type="text"
          icon={<MenuOutlined />}
          onClick={onOpenNav}
          aria-label={t('nav.menu')}
        />
      ) : onToggleSidebar ? (
        <Tooltip title={toggleLabel}>
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={onToggleSidebar}
            aria-label={toggleLabel}
            aria-expanded={!collapsed}
          />
        </Tooltip>
      ) : null}
      <div className="topbar-spacer" />
      <ProjectSelector />
      <LanguageSwitch />
      <ThemeToggle />
      <UserMenu />
    </Layout.Header>
  );
}
