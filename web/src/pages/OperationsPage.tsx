import { ReloadOutlined } from '@ant-design/icons';
import { App, Button, Card, Popconfirm, Table, Tabs, Tag, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useCancelOperation, useOperations } from '@/features/operations/queries';
import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import type { LxdOperation } from '@/shared/types/operation';

type OperationTab = 'running' | 'success' | 'failure';

const STATUS_COLOR: Record<string, string> = {
  Running: 'processing',
  Success: 'success',
  Failure: 'error',
  Cancelled: 'default',
};

export function OperationsPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const operationsQuery = useOperations(project);
  const cancelMutation = useCancelOperation(project);
  const [tab, setTab] = useState<OperationTab>('running');

  const operations = operationsQuery.data ?? {};
  const list = operations[tab] ?? [];

  const handleCancel = (id: string) => {
    cancelMutation.mutate(id, {
      onSuccess: () => message.success(t('operations.cancelSuccess')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const columns: TableProps<LxdOperation>['columns'] = [
    {
      title: t('operations.description'),
      dataIndex: 'description',
      render: (value: string, record) => value || record.id,
    },
    {
      title: t('operations.class'),
      dataIndex: 'class',
      width: 110,
      render: (value?: string) => <Tag variant="filled">{value || '—'}</Tag>,
    },
    {
      title: t('operations.status'),
      dataIndex: 'status',
      width: 110,
      render: (status: string) => (
        <Tag variant="filled" color={STATUS_COLOR[status] ?? 'default'}>
          {status}
        </Tag>
      ),
    },
    {
      title: t('operations.createdAt'),
      dataIndex: 'created_at',
      width: 150,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('operations.updatedAt'),
      dataIndex: 'updated_at',
      width: 150,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 110,
      render: (_, record) =>
        record.status === 'Running' && record.may_cancel ? (
          <Popconfirm
            title={t('operations.cancelConfirmTitle')}
            description={t('operations.cancelConfirmDesc')}
            okText={t('common.confirm')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => handleCancel(record.id)}
          >
            <Button size="small" danger type="link">
              {t('operations.cancel')}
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
        title={t('operations.title')}
        subtitle={t('operations.subtitle')}
        extra={
          <Button icon={<ReloadOutlined />} onClick={() => void operationsQuery.refetch()}>
            {t('common.refresh')}
          </Button>
        }
      />
      <Card className="apple-card table-card">
        <QueryBoundary
          isLoading={operationsQuery.isLoading}
          isError={operationsQuery.isError}
          error={operationsQuery.error}
          onRetry={() => void operationsQuery.refetch()}
        >
          <Tabs
            activeKey={tab}
            onChange={(key) => setTab(key as OperationTab)}
            items={[
              {
                key: 'running',
                label: `${t('operations.tabRunning')} (${operations.running?.length ?? 0})`,
              },
              {
                key: 'success',
                label: `${t('operations.tabSuccess')} (${operations.success?.length ?? 0})`,
              },
              {
                key: 'failure',
                label: `${t('operations.tabFailure')} (${operations.failure?.length ?? 0})`,
              },
            ]}
          />
          <Table<LxdOperation>
            rowKey="id"
            dataSource={list}
            columns={columns}
            pagination={false}
            locale={{ emptyText: t('operations.empty') }}
          />
        </QueryBoundary>
      </Card>
    </>
  );
}
