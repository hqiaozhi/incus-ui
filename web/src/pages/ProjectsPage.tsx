import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { App, Button, Card, Popconfirm, Table, Tag, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { CreateProjectModal } from '@/features/projects/components/CreateProjectModal';
import { useDeleteProject, useProjects } from '@/features/projects/queries';
import { describeError } from '@/lib/errors';
import type { LxdProject } from '@/shared/types/project';

const FEATURE_KEYS = [
  { configKey: 'features.images', labelKey: 'projects.featureImages' },
  { configKey: 'features.profiles', labelKey: 'projects.featureProfiles' },
  { configKey: 'features.storage.volumes', labelKey: 'projects.featureStorageVolumes' },
  { configKey: 'features.networks', labelKey: 'projects.featureNetworks' },
] as const;

export function ProjectsPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const projectsQuery = useProjects();
  const deleteMutation = useDeleteProject();
  const [open, setOpen] = useState(false);

  const handleDelete = (name: string) => {
    deleteMutation.mutate(name, {
      onSuccess: () => message.success(t('projects.deleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const columns: TableProps<LxdProject>['columns'] = [
    {
      title: t('projects.name'),
      dataIndex: 'name',
      render: (name: string) => (
        <Link to={`/projects/${encodeURIComponent(name)}`}>
          {name}
          {name === 'default' ? (
            <Tag variant="filled" color="blue" style={{ marginInlineStart: 8 }}>
              {t('projects.defaultTag')}
            </Tag>
          ) : null}
        </Link>
      ),
    },
    {
      title: t('projects.description'),
      dataIndex: 'description',
      render: (value: string) => value || '—',
    },
    {
      title: t('projects.features'),
      key: 'features',
      render: (_, record) => (
        <>
          {FEATURE_KEYS.filter(({ configKey }) => record.config[configKey] === 'true').map(
            ({ configKey, labelKey }) => (
              <Tag key={configKey} variant="filled">
                {t(labelKey)}
              </Tag>
            ),
          )}
        </>
      ),
    },
    {
      title: t('projects.usedByTitle'),
      key: 'usedBy',
      width: 140,
      render: (_, record) => t('projects.resourcesCount', { count: record.used_by?.length ?? 0 }),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 100,
      render: (_, record) => (
        <Popconfirm
          title={t('projects.deleteConfirmTitle')}
          description={t('projects.deleteConfirmDesc', { name: record.name })}
          okText={t('common.delete')}
          cancelText={t('common.cancel')}
          okButtonProps={{ danger: true }}
          disabled={record.name === 'default'}
          onConfirm={() => handleDelete(record.name)}
        >
          <Button size="small" danger type="link" disabled={record.name === 'default'}>
            {t('projects.delete')}
          </Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('projects.title')}
        subtitle={t('projects.subtitle')}
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => void projectsQuery.refetch()}>
              {t('common.refresh')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
              {t('projects.create')}
            </Button>
          </>
        }
      />
      <Card className="apple-card table-card">
        <QueryBoundary
          isLoading={projectsQuery.isLoading}
          isError={projectsQuery.isError}
          error={projectsQuery.error}
          onRetry={() => void projectsQuery.refetch()}
        >
          <Table<LxdProject>
            rowKey="name"
            dataSource={projectsQuery.data ?? []}
            columns={columns}
            pagination={false}
            locale={{ emptyText: t('common.noData') }}
          />
        </QueryBoundary>
      </Card>
      <CreateProjectModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
