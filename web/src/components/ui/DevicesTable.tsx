import { Empty, Table } from 'antd';
import { useTranslation } from 'react-i18next';

import type { LxdDevices } from '@/shared/types/device';

interface DeviceRow {
  name: string;
  type: string;
  properties: string;
}

interface DevicesTableProps {
  devices?: LxdDevices | null;
  emptyText?: string;
}

export function DevicesTable({ devices, emptyText }: DevicesTableProps) {
  const { t } = useTranslation();
  const rows: DeviceRow[] = Object.entries(devices ?? {}).map(([name, raw]) => {
    const device = raw as unknown as Record<string, unknown>;
    const { type, ...rest } = device;
    return {
      name,
      type: typeof type === 'string' ? type : '—',
      properties:
        Object.entries(rest)
          .map(([key, value]) => `${key}=${String(value)}`)
          .join('  ') || '—',
    };
  });

  if (rows.length === 0) {
    return (
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText ?? t('common.noData')} />
    );
  }

  return (
    <Table<DeviceRow>
      rowKey="name"
      size="small"
      pagination={false}
      dataSource={rows}
      columns={[
        { title: t('common.name'), dataIndex: 'name', width: 180 },
        { title: t('instances.type'), dataIndex: 'type', width: 160 },
        { title: t('instances.tabsConfig'), dataIndex: 'properties' },
      ]}
    />
  );
}
