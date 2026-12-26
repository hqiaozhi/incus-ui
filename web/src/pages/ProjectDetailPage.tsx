import { DeleteOutlined, EditOutlined } from '@ant-design/icons';
import { App, Button, Card, Popconfirm, Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { ConfigKeyValues } from '@/components/ui/ConfigKeyValues';
import { KeyValueGrid } from '@/components/ui/KeyValueGrid';
import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useDeleteProject, useProject, useProjectState } from '@/features/projects/queries';
import { describeError } from '@/lib/errors';
import { formatBytes } from '@/lib/format';
import type { ProjectStateResource } from '@/shared/types/project';

export function ProjectDetailPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { name = '' } = useParams();
  const projectQuery = useProject(name);
  const stateQuery = useProjectState(name);
  const deleteMutation = useDeleteProject();
  const project = projectQuery.data;
  const resources = stateQuery.data?.resources;

  const formatLimit = (limit?: number) =>
    limit === undefined || limit < 0 ? t('projects.unlimited') : String(limit);
  const formatCount = (item?: ProjectStateResource) =>
    item ? `${item.Usage} / ${formatLimit(item.Limit)}` : '—';
  const formatSize = (item?: ProjectStateResource) =>
    item
      ? `${formatBytes(item.Usage)} / ${item.Limit < 0 ? t('projects.unlimited') : formatBytes(item.Limit)}`
      : '—';
  const usageItems = [
    {
      key: 'instances',
      label: t('projects.resourceInstances'),
      value: formatCount(resources?.instances),
    },
    {
      key: 'containers',
      label: t('projects.resourceContainers'),
      value: formatCount(resources?.containers),
    },
    {
      key: 'vms',
      label: t('projects.resourceVirtualMachines'),
      value: formatCount(resources?.['virtual-machines']),
    },
    { key: 'cpu', label: t('projects.resourceCpu'), value: formatCount(resources?.cpu) },
    { key: 'memory', label: t('projects.resourceMemory'), value: formatSize(resources?.memory) },
    { key: 'disk', label: t('projects.resourceDisk'), value: formatSize(resources?.disk) },
    {
      key: 'networks',
      label: t('projects.resourceNetworks'),
      value: formatCount(resources?.networks),
    },
    {
      key: 'processes',
      label: t('projects.resourceProcesses'),
      value: formatCount(resources?.processes),
    },
  ];

  const handleDelete = () => {
    deleteMutation.mutate(name, {
      onSuccess: () => {
        message.success(t('projects.deleteSuccess'));
        navigate('/projects');
      },
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  return (
    <>
      <PageHeader
        backTo="/projects"
        backLabel={t('projects.detailBack')}
        title={project?.name ?? name}
        subtitle={project?.description || t('projects.detailTitle')}
        extra={
          project ? (
            <div className="inline-actions">
              <Button
                icon={<EditOutlined />}
                onClick={() => navigate(`/projects/${encodeURIComponent(name)}/edit`)}
              >
                {t('projectForm.editButton')}
              </Button>
              {name !== 'default' ? (
                <Popconfirm
                  title={t('projects.deleteConfirmTitle')}
                  description={t('projects.deleteConfirmDesc', { name })}
                  okText={t('common.delete')}
                  cancelText={t('common.cancel')}
                  okButtonProps={{ danger: true, loading: deleteMutation.isPending }}
                  onConfirm={handleDelete}
                >
                  <Button danger icon={<DeleteOutlined />}>
                    {t('projects.delete')}
                  </Button>
                </Popconfirm>
              ) : null}
            </div>
          ) : null
        }
      />
      <QueryBoundary
        isLoading={projectQuery.isLoading}
        isError={projectQuery.isError}
        error={projectQuery.error}
        onRetry={() => void projectQuery.refetch()}
      >
        {project ? (
          <div className="detail-stack">
            <Card className="apple-card" title={t('projects.detailTitle')}>
              <KeyValueGrid
                items={[
                  { key: 'name', label: t('projects.name'), value: project.name },
                  {
                    key: 'description',
                    label: t('projects.description'),
                    value: project.description || '—',
                  },
                  {
                    key: 'replica',
                    label: t('projects.features'),
                    value:
                      [
                        project.config['features.images'] === 'true'
                          ? t('projects.featureImages')
                          : null,
                        project.config['features.profiles'] === 'true'
                          ? t('projects.featureProfiles')
                          : null,
                        project.config['features.storage.volumes'] === 'true'
                          ? t('projects.featureStorageVolumes')
                          : null,
                        project.config['features.networks'] === 'true'
                          ? t('projects.featureNetworks')
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || '—',
                  },
                ]}
              />
            </Card>
            <Card className="apple-card" title={t('projects.config')}>
              <ConfigKeyValues config={project.config} emptyText={t('projects.noConfig')} />
            </Card>
            <Card className="apple-card" title={t('projects.resourceUsage')}>
              <QueryBoundary
                isLoading={stateQuery.isLoading}
                isError={stateQuery.isError}
                error={stateQuery.error}
                onRetry={() => void stateQuery.refetch()}
              >
                <KeyValueGrid items={usageItems} />
              </QueryBoundary>
            </Card>
            <Card className="apple-card" title={t('projects.usedByTitle')}>
              {project.used_by?.length ? (
                <div className="used-by-list">
                  {project.used_by.map((item) => (
                    <Tag key={item} variant="filled">
                      <Link
                        to={
                          item.startsWith('/1.0/instances/')
                            ? `/instances/${encodeURIComponent(item.split('/').pop() ?? '')}`
                            : '/projects'
                        }
                      >
                        {item}
                      </Link>
                    </Tag>
                  ))}
                </div>
              ) : (
                <span style={{ color: 'var(--text-secondary)' }}>{t('projects.noUsedBy')}</span>
              )}
            </Card>
          </div>
        ) : null}
      </QueryBoundary>
    </>
  );
}
