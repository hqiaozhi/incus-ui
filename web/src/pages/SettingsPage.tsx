import { CopyOutlined } from '@ant-design/icons';
import { App, Button, Card } from 'antd';
import { useTranslation } from 'react-i18next';

import { ConfigKeyValues } from '@/components/ui/ConfigKeyValues';
import { KeyValueGrid, type KeyValueItem } from '@/components/ui/KeyValueGrid';
import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import { useServerInfo, useSystemInfo } from '@/features/server/queries';
import { formatDuration } from '@/lib/format';

export function SettingsPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const systemQuery = useSystemInfo();
  const serverQuery = useServerInfo();
  const system = systemQuery.data;
  const server = serverQuery.data;

  const copyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      message.success(t('common.copied'));
    } catch {
      message.error(t('common.operationFailed'));
    }
  };

  const fingerprintValue = (value: string) => (
    <div className="inline-actions">
      <span className="fingerprint">{value}</span>
      <Button
        type="text"
        size="small"
        icon={<CopyOutlined />}
        aria-label={t('common.copy')}
        onClick={() => void copyText(value)}
      />
    </div>
  );

  const connectionItems: KeyValueItem[] = system
    ? [
        {
          key: 'backend',
          label: t('settings.backendUrl'),
          value: <span className="mono">{system.backend_url}</span>,
        },
        { key: 'version', label: t('settings.proxyVersion'), value: system.version },
        {
          key: 'ttl',
          label: t('settings.sessionTtl'),
          value: formatDuration(system.session_ttl_secs),
        },
        {
          key: 'serverCert',
          label: t('settings.serverCertFingerprint'),
          value: fingerprintValue(system.server_cert_fingerprint),
          span: 2,
        },
        {
          key: 'clientCert',
          label: t('settings.clientCertFingerprint'),
          value: fingerprintValue(system.client_cert_fingerprint),
          span: 2,
        },
      ]
    : [];

  const environment = server?.environment;
  const serverItems: KeyValueItem[] = server
    ? [
        {
          key: 'version',
          label: t('settings.serverVersion'),
          value: environment?.server_version ?? '—',
        },
        { key: 'api', label: t('settings.apiVersion'), value: server.api_status ?? '—' },
        {
          key: 'auth',
          label: t('settings.authMethod'),
          value: server.auth_methods?.join(', ') || server.auth || '—',
        },
        { key: 'name', label: t('settings.serverName'), value: environment?.server_name ?? '—' },
        { key: 'os', label: t('settings.os'), value: environment?.os_name ?? '—' },
        {
          key: 'arch',
          label: t('settings.architectures'),
          value: environment?.architectures?.join(', ') ?? '—',
        },
        {
          key: 'drivers',
          label: t('settings.storageDrivers'),
          value:
            environment?.storage_supported_drivers?.map((driver) => driver.name).join(', ') ?? '—',
          span: 2,
        },
        {
          key: 'cluster',
          label: t('settings.cluster'),
          value: environment?.server_clustered ? t('settings.clustered') : t('settings.standalone'),
        },
        { key: 'project', label: t('common.currentProject'), value: project },
      ]
    : [];

  return (
    <>
      <PageHeader title={t('settings.title')} subtitle={t('settings.subtitle')} />
      <div className="detail-stack">
        <Card className="apple-card" title={t('settings.connection')}>
          <QueryBoundary
            isLoading={systemQuery.isLoading}
            isError={systemQuery.isError}
            error={systemQuery.error}
            onRetry={() => void systemQuery.refetch()}
          >
            <KeyValueGrid items={connectionItems} />
          </QueryBoundary>
        </Card>
        <Card className="apple-card" title={t('settings.server')}>
          <QueryBoundary
            isLoading={serverQuery.isLoading}
            isError={serverQuery.isError}
            error={serverQuery.error}
            onRetry={() => void serverQuery.refetch()}
          >
            <KeyValueGrid items={serverItems} />
          </QueryBoundary>
        </Card>
        <Card className="apple-card" title={t('settings.serverConfig')}>
          {server ? (
            <ConfigKeyValues config={server.config} emptyText={t('settings.noConfig')} />
          ) : (
            <QueryBoundary
              isLoading={serverQuery.isLoading}
              isError={serverQuery.isError}
              error={serverQuery.error}
              onRetry={() => void serverQuery.refetch()}
            >
              <span />
            </QueryBoundary>
          )}
        </Card>
      </div>
    </>
  );
}
