import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Card, Empty, Popconfirm, Table, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useNetworkAcls, useNetworks } from '@/features/networks/queries';
import { useStoragePools } from '@/features/storage/queries';

import { DeviceFormModal } from './DeviceFormModal';
import { describeDevice } from './devices';
import type { DeviceKind, ProfileDeviceFormItem } from './types';

interface DevicesSectionProps {
  kind: DeviceKind;
  devices: ProfileDeviceFormItem[];
  project: string;
  onChange: (devices: ProfileDeviceFormItem[]) => void;
}

const LABEL_KEYS: Record<DeviceKind, string> = {
  disk: 'profileForm.menu.disk',
  nic: 'profileForm.menu.network',
  gpu: 'profileForm.menu.gpu',
  proxy: 'profileForm.menu.proxy',
  other: 'profileForm.menu.other',
};

export function DevicesSection({ kind, devices, project, onChange }: DevicesSectionProps) {
  const { t } = useTranslation();
  const poolsQuery = useStoragePools(project);
  const networksQuery = useNetworks(project);
  const aclsQuery = useNetworkAcls(project);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProfileDeviceFormItem | null>(null);

  const rows = devices.filter((device) => device.kind === kind);

  const handleSubmit = (item: ProfileDeviceFormItem) => {
    const exists = devices.some((device) => device.id === item.id);
    onChange(
      exists
        ? devices.map((device) => (device.id === item.id ? item : device))
        : [...devices, item],
    );
    setModalOpen(false);
    setEditing(null);
  };

  const columns: TableProps<ProfileDeviceFormItem>['columns'] = [
    { title: t('profileForm.device.name'), dataIndex: 'name', width: 170 },
    { title: t('profileForm.device.type'), dataIndex: 'deviceType', width: 120 },
    {
      title: t('profileForm.device.summary'),
      key: 'summary',
      render: (_, record) => <span className="mono">{describeDevice(record)}</span>,
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 120,
      render: (_, record) => (
        <div className="inline-actions">
          <Button
            size="small"
            type="link"
            icon={<EditOutlined />}
            onClick={() => {
              setEditing(record);
              setModalOpen(true);
            }}
          >
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={t('profileForm.removeDeviceConfirm', { name: record.name })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => onChange(devices.filter((device) => device.id !== record.id))}
          >
            <Button size="small" danger type="link" icon={<DeleteOutlined />}>
              {t('common.delete')}
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <Card
      className="apple-card"
      title={t(LABEL_KEYS[kind])}
      extra={
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          {t('profileForm.addDevice')}
        </Button>
      }
    >
      {rows.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('profileForm.noDevices')} />
      ) : (
        <Table<ProfileDeviceFormItem>
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={rows}
          columns={columns}
        />
      )}
      {modalOpen ? (
        <DeviceFormModal
          open={modalOpen}
          kind={kind}
          item={editing}
          devices={devices}
          pools={poolsQuery.data ?? []}
          networks={networksQuery.data ?? []}
          acls={aclsQuery.data ?? []}
          onCancel={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          onSubmit={handleSubmit}
        />
      ) : null}
    </Card>
  );
}
