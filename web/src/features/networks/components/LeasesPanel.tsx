import { ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Table, Tag, type TableProps } from 'antd';
import { useTranslation } from 'react-i18next';

import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import { ApiError } from '@/lib/http';
import type { LxdNetworkLease } from '@/shared/types/network';

import { useNetworkLeases } from '../queries';

export function LeasesPanel({ network, networkType }: { network: string; networkType?: string }) {
  const { t } = useTranslation();
  const { project } = useProjectContext();
  const leasesQuery = useNetworkLeases(project, network);
  const leasesUnsupported =
    leasesQuery.isError &&
    leasesQuery.error instanceof ApiError &&
    (leasesQuery.error.status === 501 || /not implemented/i.test(leasesQuery.error.message));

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

  if (leasesUnsupported) {
    return (
      <Alert
        type="info"
        showIcon
        title={t('networks.leasesUnsupported')}
        description={t('networks.leasesUnsupportedDesc', { type: networkType ?? '—' })}
      />
    );
  }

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
