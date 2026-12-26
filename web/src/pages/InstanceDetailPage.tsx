import {
  CloudUploadOutlined,
  CopyOutlined,
  EditOutlined,
  MoreOutlined,
  ReloadOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { App, Button, Card, Dropdown, Space, Tabs, type MenuProps } from 'antd';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';

import { DevicesTable } from '@/components/ui/DevicesTable';
import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { ConfigSections } from '@/features/configForm/ConfigSections';
import { BackupsPanel } from '@/features/instances/components/BackupsPanel';
import { InstanceActionButtons } from '@/features/instances/components/InstanceActionButtons';
import { InstanceConsole } from '@/features/instances/components/InstanceConsole';
import { InstanceCopyModal } from '@/features/instances/components/InstanceCopyModal';
import { InstanceFilesPanel } from '@/features/instances/components/InstanceFilesPanel';
import { InstanceMoveModal } from '@/features/instances/components/InstanceMoveModal';
import { InstanceOverview } from '@/features/instances/components/InstanceOverview';
import { InstanceTerminal } from '@/features/instances/components/InstanceTerminal';
import { PublishImageModal } from '@/features/instances/components/PublishImageModal';
import { RebuildInstanceModal } from '@/features/instances/components/RebuildInstanceModal';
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
  const { project, setProject } = useProjectContext();
  const instanceQuery = useInstance(project, name);
  const actionMutation = useInstanceAction(project);
  const deleteMutation = useDeleteInstance(project);
  const instance = instanceQuery.data;
  const [copyOpen, setCopyOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [rebuildOpen, setRebuildOpen] = useState(false);

  const handleInstanceMoved = (newName: string, targetProject: string) => {
    if (targetProject !== project) {
      setProject(targetProject);
    }
    navigate(`/instances/${encodeURIComponent(newName)}`);
  };

  const moreItems: MenuProps['items'] = [
    { key: 'copy', icon: <CopyOutlined />, label: t('instances.copy') },
    { key: 'move', icon: <SwapOutlined />, label: t('instances.move') },
    { key: 'publish', icon: <CloudUploadOutlined />, label: t('instances.publish') },
    { type: 'divider' },
    { key: 'rebuild', icon: <ReloadOutlined />, label: t('instances.rebuild'), danger: true },
  ];

  const handleMoreClick: MenuProps['onClick'] = ({ key }) => {
    if (key === 'copy') setCopyOpen(true);
    if (key === 'move') setMoveOpen(true);
    if (key === 'publish') setPublishOpen(true);
    if (key === 'rebuild') setRebuildOpen(true);
  };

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
        key: 'files',
        label: t('instances.tabsFiles'),
        children: instance ? (
          <InstanceFilesPanel project={project} instanceName={name} status={instance.status} />
        ) : null,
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
              <Dropdown menu={{ items: moreItems, onClick: handleMoreClick }} trigger={['click']}>
                <Button size="small" icon={<MoreOutlined />}>
                  {t('instances.moreActions')}
                </Button>
              </Dropdown>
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
      {instance ? (
        <>
          <InstanceCopyModal
            open={copyOpen}
            project={project}
            instanceName={instance.name}
            onClose={() => setCopyOpen(false)}
            onDone={handleInstanceMoved}
          />
          <InstanceMoveModal
            open={moveOpen}
            project={project}
            instanceName={instance.name}
            status={instance.status}
            onClose={() => setMoveOpen(false)}
            onDone={handleInstanceMoved}
          />
          <PublishImageModal
            open={publishOpen}
            project={project}
            instanceName={instance.name}
            onClose={() => setPublishOpen(false)}
          />
          <RebuildInstanceModal
            open={rebuildOpen}
            project={project}
            instanceName={instance.name}
            status={instance.status}
            onClose={() => setRebuildOpen(false)}
          />
        </>
      ) : null}
    </>
  );
}
