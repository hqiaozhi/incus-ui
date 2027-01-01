import { SettingOutlined } from '@ant-design/icons';
import { Button, Card, Result, Space, Spin } from 'antd';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { KeyValueGrid, type KeyValueItem } from '@/components/ui/KeyValueGrid';
import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useInstances } from '@/features/instances/queries';
import { useProjectContext } from '@/features/projects/projectContext';
import { useResources, useServerInfo } from '@/features/server/queries';
import { useBackendProfiles } from '@/features/settings/queries';
import { formatBytes } from '@/lib/format';

import { OverviewStatCards } from './overview/OverviewStatCards';
import { OverviewWarningsCard } from './overview/OverviewWarningsCard';
import { RecentInstancesCard } from './overview/RecentInstancesCard';

export function OverviewPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { project } = useProjectContext();
  const instancesQuery = useInstances(project);
  const serverQuery = useServerInfo();
  const resourcesQuery = useResources();
  const overviewFailed = instancesQuery.isError || serverQuery.isError || resourcesQuery.isError;
  const backendProfilesQuery = useBackendProfiles({ enabled: overviewFailed });
  const backendMissing =
    overviewFailed &&
    backendProfilesQuery.data !== undefined &&
    (backendProfilesQuery.data.length === 0 ||
      !backendProfilesQuery.data.some((profile) => profile.active));
  const server = serverQuery.data;
  const resources = resourcesQuery.data;
  const cpuSocket = resources?.cpu.sockets?.[0];

  const serverItems: KeyValueItem[] = server
    ? [
        {
          key: 'version',
          label: t('overview.serverVersion'),
          value: server.environment?.server_version ?? '—',
        },
        { key: 'api', label: t('overview.apiVersion'), value: server.api_status ?? '—' },
        {
          key: 'auth',
          label: t('overview.authMethod'),
          value: server.auth_methods?.join(', ') || server.auth || '—',
        },
        {
          key: 'cluster',
          label: t('overview.cluster'),
          value: server.environment?.server_clustered
            ? t('overview.clustered')
            : t('overview.standalone'),
        },
      ]
    : [];

  const resourceItems: KeyValueItem[] = resources
    ? [
        {
          key: 'cpu',
          label: t('overview.cpuModel'),
          value: cpuSocket?.name ?? resources.cpu.architecture,
        },
        { key: 'cores', label: t('overview.cpuCores'), value: String(resources.cpu.total) },
        {
          key: 'mem',
          label: t('overview.memoryTotal'),
          value: formatBytes(resources.memory.total),
        },
        {
          key: 'memUsed',
          label: t('overview.memoryUsage'),
          value: formatBytes(resources.memory.used),
        },
        { key: 'arch', label: t('overview.architecture'), value: resources.cpu.architecture },
      ]
    : [];

  if (overviewFailed && backendProfilesQuery.isLoading) {
    return (
      <>
        <PageHeader title={t('overview.title')} subtitle={t('overview.subtitle')} />
        <div className="query-state">
          <Spin size="large" />
          <span>{t('overview.checkingBackend')}</span>
        </div>
      </>
    );
  }

  if (backendMissing) {
    return (
      <>
        <PageHeader title={t('overview.title')} subtitle={t('overview.subtitle')} />
        <Card className="apple-card">
          <Result
            status="warning"
            title={t('overview.backendMissingTitle')}
            subTitle={t('overview.backendMissingDesc')}
            extra={
              <Button
                type="primary"
                icon={<SettingOutlined />}
                onClick={() => navigate('/settings/backend')}
              >
                {t('overview.goBackendSettings')}
              </Button>
            }
          />
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title={t('overview.title')} subtitle={t('overview.subtitle')} />
      <QueryBoundary
        isLoading={instancesQuery.isLoading}
        isError={instancesQuery.isError}
        error={instancesQuery.error}
        onRetry={() => void instancesQuery.refetch()}
      >
        <OverviewStatCards />
        <Space orientation="vertical" size={20} style={{ width: '100%' }}>
          <OverviewWarningsCard />
          <RecentInstancesCard instances={instancesQuery.data ?? []} />
          <div className="overview-columns">
            <Card className="apple-card" title={t('overview.serverInfo')}>
              <QueryBoundary
                isLoading={serverQuery.isLoading}
                isError={serverQuery.isError}
                error={serverQuery.error}
                onRetry={() => void serverQuery.refetch()}
              >
                <KeyValueGrid items={serverItems} />
              </QueryBoundary>
            </Card>
            <Card className="apple-card" title={t('overview.hostResources')}>
              <QueryBoundary
                isLoading={resourcesQuery.isLoading}
                isError={resourcesQuery.isError}
                error={resourcesQuery.error}
                onRetry={() => void resourcesQuery.refetch()}
              >
                <KeyValueGrid items={resourceItems} />
              </QueryBoundary>
            </Card>
          </div>
        </Space>
      </QueryBoundary>
    </>
  );
}
