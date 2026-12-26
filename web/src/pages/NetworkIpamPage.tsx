import { ReloadOutlined } from '@ant-design/icons';
import { Button, Card, Table, Tag, type TableProps } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useNetworkAllocations } from '@/features/networks/queries';
import { useProjectContext } from '@/features/projects/projectContext';
import type { LxdNetworkAllocation } from '@/shared/types/network';

const TYPE_COLOR: Record<string, string> = {
  network: 'blue',
  instance: 'green',
  'network-forward': 'purple',
};

export function NetworkIpamPage() {
  const { t } = useTranslation();
  const { project } = useProjectContext();
  const allocationsQuery = useNetworkAllocations(project);

  const allocations = useMemo(
    () =>
      [...(allocationsQuery.data ?? [])].sort((a, b) =>
        a.addresses.localeCompare(b.addresses, undefined, { numeric: true }),
      ),
    [allocationsQuery.data],
  );

  const columns: TableProps<LxdNetworkAllocation>['columns'] = [
    {
      title: t('networks.ipamAddresses'),
      dataIndex: 'addresses',
      render: (value: string) => <span className="mono">{value}</span>,
    },
    {
      title: t('networks.ipamType'),
      dataIndex: 'type',
      width: 140,
      render: (value: string) => (
        <Tag variant="filled" color={TYPE_COLOR[value] ?? 'default'}>
          {value}
        </Tag>
      ),
    },
    {
      title: t('networks.ipamNat'),
      dataIndex: 'nat',
      width: 90,
      render: (value?: boolean) => (value ? t('common.yes') : t('common.no')),
    },
    {
      title: t('networks.ipamHwaddr'),
      dataIndex: 'hwaddr',
      width: 180,
      render: (value?: string) => <span className="mono">{value || '—'}</span>,
    },
    {
      title: t('networks.ipamUsedBy'),
      dataIndex: 'used_by',
      render: (value?: string) => <span className="mono">{value || '—'}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        title={t('networks.ipamTitle')}
        subtitle={t('networks.ipamSubtitle')}
        extra={
          <Button icon={<ReloadOutlined />} onClick={() => void allocationsQuery.refetch()}>
            {t('common.refresh')}
          </Button>
        }
      />
      <Card className="apple-card table-card">
        <QueryBoundary
          isLoading={allocationsQuery.isLoading}
          isError={allocationsQuery.isError}
          error={allocationsQuery.error}
          onRetry={() => void allocationsQuery.refetch()}
        >
          <Table<LxdNetworkAllocation>
            rowKey={(record) => `${record.type}-${record.addresses}-${record.used_by}`}
            dataSource={allocations}
            columns={columns}
            pagination={false}
            locale={{ emptyText: t('networks.ipamEmpty') }}
          />
        </QueryBoundary>
      </Card>
    </>
  );
}
