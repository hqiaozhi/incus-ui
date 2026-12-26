import {
  AppstoreOutlined,
  CloudServerOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  FolderOutlined,
  GlobalOutlined,
  PictureOutlined,
  SettingOutlined,
  TeamOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Menu, type MenuProps } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';

import { useAuth } from '@/features/auth/authContext';
import { APP_VERSION } from '@/shared/constants';

interface SidebarContentProps {
  onNavigate?: () => void;
}

export function SidebarContent({ onNavigate }: SidebarContentProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const items = useMemo<MenuProps['items']>(() => {
    const entries: NonNullable<MenuProps['items']> = [
      { key: '/', icon: <DashboardOutlined />, label: t('nav.overview') },
      { key: '/instances', icon: <CloudServerOutlined />, label: t('nav.instances') },
      { key: '/profiles', icon: <AppstoreOutlined />, label: t('nav.profiles') },
      { key: '/projects', icon: <FolderOutlined />, label: t('nav.projects') },
      { key: '/networks', icon: <GlobalOutlined />, label: t('nav.networks') },
      { key: '/storage', icon: <DatabaseOutlined />, label: t('nav.storage') },
      { key: '/images', icon: <PictureOutlined />, label: t('nav.images') },
      { key: '/warnings', icon: <WarningOutlined />, label: t('nav.warnings') },
      { key: '/settings', icon: <SettingOutlined />, label: t('nav.settings') },
    ];
    if (user?.role === 'admin') {
      entries.push({ key: '/users', icon: <TeamOutlined />, label: t('nav.users') });
    }
    return entries;
  }, [t, user?.role]);

  const selectedKey = useMemo(() => {
    if (location.pathname === '/') {
      return '/';
    }
    return `/${location.pathname.split('/')[1] ?? ''}`;
  }, [location.pathname]);

  const handleClick: MenuProps['onClick'] = ({ key }) => {
    navigate(key);
    onNavigate?.();
  };

  return (
    <div className="sidebar-inner">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <CloudServerOutlined />
        </span>
        <span className="brand-name">{t('common.appName')}</span>
      </div>
      <Menu
        style={{ flex: 1, borderInlineEnd: 'none', background: 'transparent' }}
        mode="inline"
        selectedKeys={[selectedKey]}
        items={items}
        onClick={handleClick}
      />
      <div className="sidebar-footer">Incus UI v{APP_VERSION}</div>
    </div>
  );
}
