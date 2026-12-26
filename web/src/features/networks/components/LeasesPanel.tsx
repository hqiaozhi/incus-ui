import { ReloadOutlined } from '@ant-design/icons';
import { Button, Table, Tag, type TableProps } from 'antd';
import { useTranslation } from 'react-i18next';

import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import type { LxdNetworkLease } from '@/shared/types/network';

import { useNetworkLeases } from '../queries';

export function LeasesPanel({ network }: { network: string }) {
  const { t } = useTranslation();
  const { project } = useProjectContext();
  const leasesQuery = useNetworkLeases(project, network);

  const columns: TableProps<LxdNetworkLease>['columns'] = [
    { title: t('networks.leaseHostname'), dataIndex: 'hostname', render: (v?: string) => v || '—' },
    {
      title: t('networks.leaseAddress'),
      dataIndex: 'address',
      width: 160,
      render: (value: string) => <span className="mono">{value}</span>,
    },
    {
      title: t('networks.leaseHwaddr'),
      dataIndex: 'hwaddr',
      width: 170,
      render: (value?: string) => <span className="mono">{value || '—'}</span>,
    },
    {
      title: t('networks.leaseType'),
      dataIndex: 'type',
      width: 110,
      render: (value?: string) =>
        value ? (
          <Tag variant="filled" color={value === 'dynamic' ? 'green' : 'default'}>
            {value}
          </Tag>
        ) : (
          '—'
        ),
    },
    {
      title: t('networks.leaseLocation'),
      dataIndex: 'location',
      width: 120,
      render: (v?: string) => v || '—',
    },
  ];

  return (
    <>
      <div className="filter-bar">
        <div className="filter-spacer" />
        <Button icon={<ReloadOutlined />} onClick={() => void leasesQuery.refetch()}>
          {t('common.refresh')}
        </Button>
      </div>
      <QueryBoundary
        isLoading={leasesQuery.isLoading}
        isError={leasesQuery.isError}
        error={leasesQuery.error}
        onRetry={() => void leasesQuery.refetch()}
      >
        <Table<LxdNetworkLease>
          rowKey={(record) => `${record.type}-${record.address}-${record.hwaddr}`}
          size="middle"
          pagination={false}
          dataSource={leasesQuery.data ?? []}
          columns={columns}
          locale={{ emptyText: t('networks.leaseEmpty') }}
        />
      </QueryBoundary>
    </>
  );
}
