import { ReloadOutlined } from '@ant-design/icons';
import { App, Button, Card, Popconfirm, Select, Table, Tag, Tooltip, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import {
  useAcknowledgeWarning,
  useDeleteWarning,
  useResolveWarning,
  useWarnings,
} from '@/features/warnings/queries';
import { describeError } from '@/lib/errors';
import { formatDate, shortId } from '@/lib/format';
import type { LxdWarning, LxdWarningSeverity, LxdWarningStatus } from '@/shared/types/warning';

const SEVERITY_COLOR: Record<LxdWarningSeverity, string> = {
  high: 'red',
  moderate: 'orange',
  low: 'blue',
};

const STATUS_COLOR: Record<LxdWarningStatus, string> = {
  new: 'red',
  acknowledged: 'default',
  resolved: 'green',
};

export function WarningsPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const warningsQuery = useWarnings(project);
  const acknowledgeMutation = useAcknowledgeWarning(project);
  const resolveMutation = useResolveWarning(project);
  const deleteMutation = useDeleteWarning(project);
  const [statusFilter, setStatusFilter] = useState<'all' | LxdWarningStatus>('all');

  const handleAcknowledge = (uuid: string) => {
    acknowledgeMutation.mutate(uuid, {
      onSuccess: () => message.success(t('warnings.acknowledged')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const handleResolve = (uuid: string) => {
    resolveMutation.mutate(uuid, {
      onSuccess: () => message.success(t('warnings.resolved')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const allWarnings = warningsQuery.data ?? [];
  const warnings =
    statusFilter === 'all'
      ? allWarnings
      : allWarnings.filter((warning) => warning.status === statusFilter);

  const handleDelete = (uuid: string) => {
    deleteMutation.mutate(uuid, {
      onSuccess: () => message.success(t('warnings.deleted')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const columns: TableProps<LxdWarning>['columns'] = [
    {
      title: t('warnings.uuid'),
      dataIndex: 'uuid',
      width: 130,
      render: (uuid: string) => (
        <Tooltip title={uuid}>
          <span className="mono">{shortId(uuid, 10)}</span>
        </Tooltip>
      ),
    },
    {
      title: t('warnings.severity'),
      dataIndex: 'severity',
      width: 90,
      render: (severity: LxdWarningSeverity) => (
        <Tag variant="filled" color={SEVERITY_COLOR[severity] ?? 'default'}>
          {t(`warnings.severity${severity.charAt(0).toUpperCase()}${severity.slice(1)}`)}
        </Tag>
      ),
    },
    {
      title: t('warnings.status'),
      dataIndex: 'status',
      width: 100,
      render: (status: LxdWarningStatus) => (
        <Tag variant="filled" color={STATUS_COLOR[status] ?? 'default'}>
          {t(`warnings.status${status.charAt(0).toUpperCase()}${status.slice(1)}`)}
        </Tag>
      ),
    },
    { title: t('warnings.type'), dataIndex: 'type', width: 150 },
    { title: t('warnings.project'), dataIndex: 'project', width: 100 },
    { title: t('warnings.lastMessage'), dataIndex: 'last_message' },
    {
      title: t('warnings.count'),
      dataIndex: 'count',
      width: 90,
    },
    {
      title: t('warnings.created'),
      dataIndex: 'last_seen_at',
      width: 150,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 220,
      render: (_, record) => (
        <div className="inline-actions">
          {record.status === 'new' ? (
            <Popconfirm
              title={t('warnings.acknowledgeConfirmTitle')}
              description={t('warnings.acknowledgeConfirmDesc')}
              okText={t('warnings.acknowledge')}
              cancelText={t('common.cancel')}
              onConfirm={() => handleAcknowledge(record.uuid)}
            >
              <Button size="small" type="link">
                {t('warnings.acknowledge')}
              </Button>
            </Popconfirm>
          ) : null}
          {record.status !== 'resolved' ? (
            <Popconfirm
              title={t('warnings.resolveConfirmTitle')}
              description={t('warnings.resolveConfirmDesc')}
              okText={t('warnings.resolve')}
              cancelText={t('common.cancel')}
              onConfirm={() => handleResolve(record.uuid)}
            >
              <Button size="small" type="link">
                {t('warnings.resolve')}
              </Button>
            </Popconfirm>
          ) : null}
          <Popconfirm
            title={t('warnings.deleteConfirmTitle')}
            description={t('warnings.deleteConfirmDesc')}
            okText={t('warnings.delete')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record.uuid)}
          >
            <Button size="small" danger type="link">
              {t('warnings.delete')}
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('warnings.title')}
        subtitle={t('warnings.subtitle')}
        extra={
          <Button icon={<ReloadOutlined />} onClick={() => void warningsQuery.refetch()}>
            {t('common.refresh')}
          </Button>
        }
      />
      <Card className="apple-card table-card">
        <QueryBoundary
          isLoading={warningsQuery.isLoading}
          isError={warningsQuery.isError}
          error={warningsQuery.error}
          onRetry={() => void warningsQuery.refetch()}
        >
          <div className="filter-bar">
            <Select
              aria-label={t('warnings.filterStatus')}
              value={statusFilter}
              onChange={(value) => setStatusFilter(value)}
              style={{ width: 180 }}
              options={[
                { value: 'all', label: t('warnings.filterAll') },
                { value: 'new', label: t('warnings.statusNew') },
                { value: 'acknowledged', label: t('warnings.statusAcknowledged') },
                { value: 'resolved', label: t('warnings.statusResolved') },
              ]}
            />
            <div className="filter-spacer" />
          </div>
          <Table<LxdWarning>
            rowKey="uuid"
            dataSource={warnings}
            columns={columns}
            pagination={false}
            locale={{ emptyText: t('warnings.empty') }}
          />
        </QueryBoundary>
      </Card>
    </>
  );
}
