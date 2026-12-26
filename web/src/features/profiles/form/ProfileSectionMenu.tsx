import { Menu, type MenuProps } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { DeviceKind, ProfileDeviceFormItem, ProfileSectionId } from './types';

interface ProfileSectionMenuProps {
  active: ProfileSectionId;
  devices: ProfileDeviceFormItem[];
  onChange: (section: ProfileSectionId) => void;
}

const DEVICE_ITEMS: { id: ProfileSectionId; labelKey: string; kind: DeviceKind }[] = [
  { id: 'disk', labelKey: 'profileForm.menu.disk', kind: 'disk' },
  { id: 'network', labelKey: 'profileForm.menu.network', kind: 'nic' },
  { id: 'gpu', labelKey: 'profileForm.menu.gpu', kind: 'gpu' },
  { id: 'proxy', labelKey: 'profileForm.menu.proxy', kind: 'proxy' },
  { id: 'other', labelKey: 'profileForm.menu.other', kind: 'other' },
];

const TOP_LEVEL_ITEMS: { id: ProfileSectionId; labelKey: string }[] = [
  { id: 'limits', labelKey: 'profileForm.menu.limits' },
  { id: 'security', labelKey: 'profileForm.menu.security' },
  { id: 'snapshots', labelKey: 'profileForm.menu.snapshots' },
  { id: 'migration', labelKey: 'profileForm.menu.migration' },
  { id: 'boot', labelKey: 'profileForm.menu.boot' },
  { id: 'cloudInit', labelKey: 'profileForm.menu.cloudInit' },
];

function boldWhenConfigured(label: string, configured: boolean) {
  return <span style={{ fontWeight: configured ? 600 : undefined }}>{label}</span>;
}

export function ProfileSectionMenu({ active, devices, onChange }: ProfileSectionMenuProps) {
  const { t } = useTranslation();

  const items: MenuProps['items'] = useMemo(
    () => [
      { key: 'main', label: t('profileForm.menu.main') },
      {
        key: 'devices',
        label: t('profileForm.menu.devices'),
        children: DEVICE_ITEMS.map((item) => {
          const count = devices.filter((device) => device.kind === item.kind).length;
          return {
            key: item.id,
            label: boldWhenConfigured(t(item.labelKey), count > 0),
          };
        }),
      },
      ...TOP_LEVEL_ITEMS.map((item) => ({
        key: item.id,
        label: t(item.labelKey),
      })),
    ],
    [devices, t],
  );

  return (
    <Menu
      mode="inline"
      selectedKeys={[active]}
      defaultOpenKeys={['devices']}
      items={items}
      onClick={({ key }) => {
        if (key !== 'devices') onChange(key as ProfileSectionId);
      }}
    />
  );
}
