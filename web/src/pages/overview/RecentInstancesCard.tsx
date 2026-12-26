import { Card, Table, Tag, type TableProps } from 'antd';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';

import { StatusTag } from '@/components/ui/StatusTag';
import {
  formatBytes,
  formatDate,
  formatPercent,
  getInstancePrimaryIp,
  percentOf,
} from '@/lib/format';
import type { LxdInstance } from '@/shared/types/instance';

export function RecentInstancesCard({ instances }: { instances: LxdInstance[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const columns: TableProps<LxdInstance>['columns'] = [
    {
      title: t('instances.name'),
      dataIndex: 'name',
      render: (name: string) => <Link to={`/instances/${encodeURIComponent(name)}`}>{name}</Link>,
    },
    {
      title: t('instances.status'),
      dataIndex: 'status',
      width: 120,
      render: (status: string) => <StatusTag status={status} />,
    },
    {
      title: t('instances.type'),
      dataIndex: 'type',
      width: 110,
      render: (type: string) => (
        <Tag variant="filled">
          {type === 'virtual-machine' ? t('instances.typeVm') : t('instances.typeContainer')}
        </Tag>
      ),
    },
    {
      title: t('instances.ipv4'),
      key: 'ipv4',
      width: 140,
      render: (_, record) => <span className="mono">{getInstancePrimaryIp(record)}</span>,
    },
    {
      title: t('instances.memory'),
      key: 'memory',
      width: 170,
      render: (_, record) => {
        const memory = record.state?.memory;
        if (!memory || !memory.total) {
          return '—';
        }
        const percent = percentOf(memory.usage, memory.total);
        return `${formatPercent(percent)} (${formatBytes(memory.usage)})`;
      },
    },
    {
      title: t('common.created'),
      dataIndex: 'created_at',
      width: 150,
      render: (value: string) => formatDate(value),
    },
  ];

  return (
    <Card
      className="apple-card table-card"
      title={t('overview.recentInstances')}
      extra={<Link to="/instances">{t('common.viewAll')}</Link>}
    >
      <Table<LxdInstance>
        rowKey="name"
        size="middle"
        pagination={false}
        dataSource={instances.slice(0, 5)}
        columns={columns}
        locale={{ emptyText: t('overview.noInstances') }}
        onRow={(record) => ({
          className: 'clickable-row',
          onClick: () => navigate(`/instances/${encodeURIComponent(record.name)}`),
        })}
      />
    </Card>
  );
}
