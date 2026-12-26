import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { App, Button, Card, Popconfirm, Table, Tag, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { ConfigKeyValues } from '@/components/ui/ConfigKeyValues';
import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { CreateNetworkModal } from '@/features/networks/components/CreateNetworkModal';
import { useDeleteNetwork, useNetworks } from '@/features/networks/queries';
import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import type { LxdNetwork } from '@/shared/types/network';

export function NetworksPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const networksQuery = useNetworks(project);
  const deleteMutation = useDeleteNetwork(project);
  const [open, setOpen] = useState(false);

  const handleDelete = (name: string) => {
    deleteMutation.mutate(name, {
      onSuccess: () => message.success(t('networks.deleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const columns: TableProps<LxdNetwork>['columns'] = [
    {
      title: t('networks.name'),
      dataIndex: 'name',
      render: (name: string) => <Link to={`/networks/${encodeURIComponent(name)}`}>{name}</Link>,
    },
    {
      title: t('networks.type'),
      dataIndex: 'type',
      width: 110,
      render: (type: string) => <Tag variant="filled">{type}</Tag>,
    },
    {
      title: t('networks.managed'),
      dataIndex: 'managed',
      width: 100,
      render: (managed?: boolean) => (
        <Tag variant="filled" color={managed ? 'green' : 'default'}>
          {managed ? t('networks.managed') : t('networks.unmanaged')}
        </Tag>
      ),
    },
    {
      title: t('networks.ipv4'),
      key: 'ipv4',
      render: (_, record) => <span className="mono">{record.config['ipv4.address'] ?? '—'}</span>,
    },
    {
      title: t('networks.ipv6'),
      key: 'ipv6',
      render: (_, record) => <span className="mono">{record.config['ipv6.address'] ?? '—'}</span>,
    },
    {
      title: t('networks.status'),
      dataIndex: 'status',
      width: 110,
      render: (status?: string) => status || '—',
    },
    {
      title: t('networks.usedBy'),
      key: 'usedBy',
      width: 90,
      render: (_, record) => record.used_by?.length ?? 0,
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 100,
      render: (_, record) =>
        record.managed ? (
          <Popconfirm
            title={t('networks.deleteConfirmTitle')}
            description={t('networks.deleteConfirmDesc', { name: record.name })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record.name)}
          >
            <Button size="small" danger type="link">
              {t('networks.delete')}
            </Button>
          </Popconfirm>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('networks.title')}
        subtitle={t('networks.subtitle')}
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => void networksQuery.refetch()}>
              {t('common.refresh')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
              {t('networks.create')}
            </Button>
          </>
        }
      />
      <Card className="apple-card table-card">
        <QueryBoundary
          isLoading={networksQuery.isLoading}
          isError={networksQuery.isError}
          error={networksQuery.error}
          onRetry={() => void networksQuery.refetch()}
        >
          <Table<LxdNetwork>
            rowKey="name"
            dataSource={networksQuery.data ?? []}
            columns={columns}
            pagination={false}
            locale={{ emptyText: t('common.noData') }}
            expandable={{
              rowExpandable: (record) => Object.keys(record.config ?? {}).length > 0,
              expandedRowRender: (record) => (
                <ConfigKeyValues config={record.config} emptyText={t('networks.noConfig')} />
              ),
            }}
          />
        </QueryBoundary>
      </Card>
      <CreateNetworkModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
