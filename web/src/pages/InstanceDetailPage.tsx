import { EditOutlined } from '@ant-design/icons';
import { App, Button, Card, Space, Tabs } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';

import { DevicesTable } from '@/components/ui/DevicesTable';
import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { ConfigSections } from '@/features/configForm/ConfigSections';
import { BackupsPanel } from '@/features/instances/components/BackupsPanel';
import { InstanceActionButtons } from '@/features/instances/components/InstanceActionButtons';
import { InstanceConsole } from '@/features/instances/components/InstanceConsole';
import { InstanceOverview } from '@/features/instances/components/InstanceOverview';
import { InstanceTerminal } from '@/features/instances/components/InstanceTerminal';
import { LogsPanel } from '@/features/instances/components/LogsPanel';
import { SnapshotsPanel } from '@/features/instances/components/SnapshotsPanel';
import { useDeleteInstance, useInstance, useInstanceAction } from '@/features/instances/queries';
import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import type { LxdInstanceAction } from '@/shared/types/instance';

export function InstanceDetailPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { name = '' } = useParams();
  const { project } = useProjectContext();
  const instanceQuery = useInstance(project, name);
  const actionMutation = useInstanceAction(project);
  const deleteMutation = useDeleteInstance(project);
  const instance = instanceQuery.data;

  const runAction = (action: LxdInstanceAction, options?: { force?: boolean }) => {
    actionMutation.mutate(
      { name, action, force: options?.force },
      {
        onSuccess: () => message.success(t('instances.actionSuccess')),
        onError: (error) => message.error(describeError(error, t, 'instances.actionFailed')),
      },
    );
  };

  const removeInstance = () => {
    deleteMutation.mutate(name, {
      onSuccess: () => {
        message.success(t('instances.deleteSuccess'));
        navigate('/instances');
      },
      onError: (error) => message.error(describeError(error, t, 'instances.actionFailed')),
    });
  };

  const tabs = useMemo(
    () => [
      {
        key: 'overview',
        label: t('instances.tabsOverview'),
        children: instance ? <InstanceOverview instance={instance} /> : null,
      },
      {
        key: 'console',
        label: t('instances.tabsConsole'),
        children: instance ? <InstanceConsole instance={instance} project={project} /> : null,
      },
      {
        key: 'terminal',
        label: t('instances.tabsTerminal'),
        children: instance ? <InstanceTerminal instance={instance} project={project} /> : null,
      },
      {
        key: 'config',
        label: t('instances.tabsConfig'),
        children: instance ? (
          <div className="detail-stack">
            <Card
              className="apple-card"
              title={t('instances.tabsConfig')}
              extra={
                <Button
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => navigate(`/instances/${encodeURIComponent(name)}/edit`)}
                >
                  {t('instanceForm.editButton')}
                </Button>
              }
            >
              <ConfigSections
                config={instance.expanded_config ?? instance.config}
                emptyText={t('instances.configEmpty')}
              />
            </Card>
            <Card className="apple-card" title={t('instances.devices')}>
              <DevicesTable
                devices={instance.expanded_devices ?? instance.devices}
                emptyText={t('instances.devicesEmpty')}
              />
            </Card>
          </div>
        ) : null,
      },
      {
        key: 'snapshots',
        label: t('instances.tabsSnapshots'),
        children: <SnapshotsPanel project={project} instanceName={name} />,
      },
      {
        key: 'backups',
        label: t('instances.tabsBackups'),
        children: <BackupsPanel project={project} instanceName={name} />,
      },
      {
        key: 'logs',
        label: t('instances.tabsLogs'),
        children: <LogsPanel project={project} instanceName={name} />,
      },
    ],
    [instance, name, navigate, project, t],
  );

  return (
    <>
      <PageHeader
        backTo="/instances"
        backLabel={t('instances.backToList')}
        title={instance?.name ?? name}
        subtitle={instance ? `${instance.project} · ${instance.architecture}` : undefined}
        extra={
          instance ? (
            <Space size={4} wrap>
              <Button
                size="small"
                icon={<EditOutlined />}
                onClick={() => navigate(`/instances/${encodeURIComponent(name)}/edit`)}
              >
                {t('instanceForm.editButton')}
              </Button>
              <InstanceActionButtons
                instanceName={instance.name}
                status={instance.status}
                busy={actionMutation.isPending || deleteMutation.isPending}
                showLabels
                deleteTitle={t('instances.deleteConfirmTitle')}
                deleteDescription={t('instances.deleteConfirmDesc', { name: instance.name })}
                onAction={runAction}
                onDelete={removeInstance}
              />
            </Space>
          ) : null
        }
      />
      <QueryBoundary
        isLoading={instanceQuery.isLoading}
        isError={instanceQuery.isError}
        error={instanceQuery.error}
        onRetry={() => void instanceQuery.refetch()}
      >
        <Card className="apple-card">
          <Tabs items={tabs} destroyOnHidden={false} />
        </Card>
      </QueryBoundary>
    </>
  );
}
