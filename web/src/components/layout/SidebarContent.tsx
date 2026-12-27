import {
  AppstoreOutlined,
  CloudServerOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  DeploymentUnitOutlined,
  FolderOutlined,
  GlobalOutlined,
  HistoryOutlined,
  SettingOutlined,
  TeamOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Menu, type MenuProps } from 'antd';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';

import { useAuth } from '@/features/auth/authContext';
import { APP_VERSION } from '@/shared/constants';

interface SidebarContentProps {
  collapsed?: boolean;
  onNavigate?: () => void;
}

const GROUP_KEYS = [
  'group:networks',
  'group:storage',
  'group:images',
  'group:cluster',
  'group:settings',
];

const DETAIL_PREFIX_MAP: Array<[string, string]> = [
  ['/instances/', '/instances'],
  ['/profiles/', '/profiles'],
  ['/projects/', '/projects'],
];

const STORAGE_STATIC_PATHS = ['/storage/pools', '/storage/volumes', '/storage/buckets'];

function resolveSelectedKey(pathname: string, leafPaths: string[]): string {
  if (pathname === '/') {
    return '/';
  }
  for (const [prefix, target] of DETAIL_PREFIX_MAP) {
    if (pathname.startsWith(prefix)) {
      return target;
    }
  }
  if (
    pathname.startsWith('/storage/') &&
    !STORAGE_STATIC_PATHS.some((p) => pathname.startsWith(p))
  ) {
    return '/storage/pools';
  }
  const matched = leafPaths
    .filter((path) => pathname === path || pathname.startsWith(`${path}/`))
    .sort((a, b) => b.length - a.length)[0];
  return matched ?? '/';
}

export function SidebarContent({ collapsed = false, onNavigate }: SidebarContentProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';

  const leafPaths = useMemo(() => {
    const base = [
      '/',
      '/instances',
      '/profiles',
      '/projects',
      '/networks',
      '/networks/acls',
      '/networks/ipam',
      '/networks/zones',
      '/networks/integrations',
      '/storage/pools',
      '/storage/volumes',
      '/storage/buckets',
      '/images/local',
      '/images/remote',
      '/images/iso',
      '/cluster/members',
      '/cluster/groups',
      '/operations',
      '/warnings',
      '/settings/system',
    ];
    return isAdmin
      ? [
          ...base,
          '/settings/backend',
          '/settings/images',
          '/settings/certs',
          '/settings/users',
          '/settings/audit',
        ]
      : base;
  }, [isAdmin]);

  const items = useMemo<MenuProps['items']>(() => {
    const settingsChildren: NonNullable<MenuProps['items']> = [];
    if (isAdmin) {
      settingsChildren.push({ key: '/settings/backend', label: t('nav.settingsBackend') });
      settingsChildren.push({ key: '/settings/images', label: t('nav.imageSettings') });
      settingsChildren.push({ key: '/settings/certs', label: t('nav.certificates') });
    }
    settingsChildren.push({ key: '/settings/system', label: t('nav.settingsSystem') });
    if (isAdmin) {
      settingsChildren.push({ key: '/settings/users', label: t('nav.users') });
      settingsChildren.push({ key: '/settings/audit', label: t('nav.auditLogs') });
    }
    return [
      { key: '/', icon: <DashboardOutlined />, label: t('nav.overview') },
      { key: '/instances', icon: <CloudServerOutlined />, label: t('nav.instances') },
      { key: '/profiles', icon: <AppstoreOutlined />, label: t('nav.profiles') },
      { key: '/projects', icon: <FolderOutlined />, label: t('nav.projects') },
      {
        key: 'group:networks',
        icon: <GlobalOutlined />,
        label: t('nav.networking'),
        children: [
          { key: '/networks', label: t('nav.networksList') },
          { key: '/networks/acls', label: t('nav.networkAcls') },
          { key: '/networks/ipam', label: t('nav.networkIpam') },
          { key: '/networks/zones', label: t('nav.networkZones') },
          { key: '/networks/integrations', label: t('nav.networkIntegrations') },
        ],
      },
      {
        key: 'group:storage',
        icon: <DatabaseOutlined />,
        label: t('nav.storage'),
        children: [
          { key: '/storage/pools', label: t('nav.storagePools') },
          { key: '/storage/volumes', label: t('nav.storageVolumes') },
          { key: '/storage/buckets', label: t('nav.storageBuckets') },
        ],
      },
      {
        key: 'group:images',
        icon: <DeploymentUnitOutlined />,
        label: t('nav.images'),
        children: [
          { key: '/images/local', label: t('nav.imagesLocal') },
          { key: '/images/remote', label: t('nav.imagesRemote') },
          { key: '/images/iso', label: t('nav.imagesIso') },
        ],
      },
      {
        key: 'group:cluster',
        icon: <TeamOutlined />,
        label: t('nav.clustering'),
        children: [
          { key: '/cluster/members', label: t('nav.clusterMembers') },
          { key: '/cluster/groups', label: t('nav.clusterGroups') },
        ],
      },
      { key: '/operations', icon: <HistoryOutlined />, label: t('nav.operations') },
      { key: '/warnings', icon: <WarningOutlined />, label: t('nav.warnings') },
      {
        key: 'group:settings',
        icon: <SettingOutlined />,
        label: t('nav.settings'),
        children: settingsChildren,
      },
    ];
  }, [t, isAdmin]);

  const selectedKey = useMemo(
    () => resolveSelectedKey(location.pathname, leafPaths),
    [location.pathname, leafPaths],
  );

  const [openKeys, setOpenKeys] = useState<string[]>([]);
  const activeGroupKey = `group:${selectedKey.split('/')[1] ?? ''}`;
  const displayOpenKeys = useMemo(() => {
    const keys = new Set(openKeys);
    if (GROUP_KEYS.includes(activeGroupKey)) {
      keys.add(activeGroupKey);
    }
    return [...keys];
  }, [openKeys, activeGroupKey]);

  const handleClick: MenuProps['onClick'] = ({ key }) => {
    navigate(key);
    onNavigate?.();
  };

  const handleOpenChange: MenuProps['onOpenChange'] = (keys) => {
    setOpenKeys(keys as string[]);
  };

  return (
    <div className={`sidebar-inner${collapsed ? ' sidebar-inner--collapsed' : ''}`}>
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <CloudServerOutlined />
        </span>
        {collapsed ? null : <span className="brand-name">{t('common.appName')}</span>}
      </div>
      <Menu
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'hidden',
          borderInlineEnd: 'none',
          background: 'transparent',
        }}
        mode="inline"
        inlineCollapsed={collapsed}
        selectedKeys={[selectedKey]}
        items={items}
        onClick={handleClick}
        {...(collapsed ? {} : { openKeys: displayOpenKeys, onOpenChange: handleOpenChange })}
      />
      <div className="sidebar-footer">
        {collapsed ? `v${APP_VERSION}` : `Incus UI v${APP_VERSION}`}
      </div>
    </div>
  );
}
