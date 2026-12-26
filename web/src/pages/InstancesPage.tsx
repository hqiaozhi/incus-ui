import {
  ImportOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { App, Button, Card, Input, Select, Table } from 'antd';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { ImportBackupModal } from '@/features/instances/components/ImportBackupModal';
import { useInstanceColumns } from '@/features/instances/components/instanceColumns';
import { useDeleteInstance, useInstanceAction, useInstances } from '@/features/instances/queries';
import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import type { LxdInstance, LxdInstanceAction, LxdInstanceStatus } from '@/shared/types/instance';

const STATUS_FILTERS: LxdInstanceStatus[] = [
  'Running',
  'Stopped',
  'Frozen',
  'Error',
  'Starting',
  'Stopping',
  'Restarting',
];

export function InstancesPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { project } = useProjectContext();
  const instancesQuery = useInstances(project);
  const actionMutation = useInstanceAction(project);
  const deleteMutation = useDeleteInstance(project);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [importOpen, setImportOpen] = useState(false);

  const instances = useMemo(() => instancesQuery.data ?? [], [instancesQuery.data]);
  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return instances.filter((item) => {
      const matchName = !keyword || item.name.toLowerCase().includes(keyword);
      const matchStatus = !statusFilter || item.status === statusFilter;
      return matchName && matchStatus;
    });
  }, [instances, search, statusFilter]);

  const busyName =
    (actionMutation.isPending ? actionMutation.variables?.name : undefined) ??
    (deleteMutation.isPending ? deleteMutation.variables : undefined);

  const runAction = (
    name: string,
    action: LxdInstanceAction,
    options?: { force?: boolean },
  ) => {
    actionMutation.mutate(
      { name, action, force: options?.force },
      {
        onSuccess: () => message.success(t('instances.actionSuccess')),
        onError: (error) => message.error(describeError(error, t, 'instances.actionFailed')),
      },
    );
  };

  const removeInstance = (name: string) => {
    deleteMutation.mutate(name, {
      onSuccess: () => message.success(t('instances.deleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'instances.actionFailed')),
    });
  };

  const columns = useInstanceColumns({ busyName, onAction: runAction, onDelete: removeInstance });

  return (
    <>
      <PageHeader
        title={t('instances.title')}
        subtitle={t('instances.subtitle')}
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => void instancesQuery.refetch()}>
              {t('common.refresh')}
            </Button>
            <Button icon={<ImportOutlined />} onClick={() => setImportOpen(true)}>
              {t('instances.importBackup')}
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate('/instances/create')}
            >
              {t('instances.create')}
            </Button>
          </>
        }
      />

      <div className="filter-bar">
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder={t('instances.searchPlaceholder')}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          style={{ maxWidth: 280 }}
        />
        <Select
          allowClear
          placeholder={t('instances.allStatuses')}
          value={statusFilter}
          onChange={setStatusFilter}
          options={STATUS_FILTERS.map((status) => ({
            value: status,
            label: t(`instanceStatus.${status}`),
          }))}
          popupMatchSelectWidth={false}
        />
        <div className="filter-spacer" />
        <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
          {filtered.length} / {instances.length}
        </span>
      </div>

      <Card className="apple-card table-card">
        <QueryBoundary
          isLoading={instancesQuery.isLoading}
          isError={instancesQuery.isError}
          error={instancesQuery.error}
          onRetry={() => void instancesQuery.refetch()}
        >
          <Table<LxdInstance>
            rowKey="name"
            dataSource={filtered}
            columns={columns}
            pagination={{ pageSize: 20, hideOnSinglePage: true }}
            locale={{
              emptyText: instances.length === 0 ? t('instances.noData') : t('instances.noMatch'),
            }}
            onRow={(record) => ({
              className: 'clickable-row',
              onClick: () => navigate(`/instances/${encodeURIComponent(record.name)}`),
            })}
          />
        </QueryBoundary>
      </Card>
      <ImportBackupModal open={importOpen} project={project} onClose={() => setImportOpen(false)} />
    </>
  );
}
