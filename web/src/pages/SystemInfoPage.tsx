import { CopyOutlined, EditOutlined } from '@ant-design/icons';
import { App, Button, Card, Form, InputNumber } from 'antd';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfigKeyValues } from '@/components/ui/ConfigKeyValues';
import { ConfigMapModal } from '@/components/ui/ConfigMapModal';
import { KeyValueGrid, type KeyValueItem } from '@/components/ui/KeyValueGrid';
import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useAuth } from '@/features/auth/authContext';
import { useProjectContext } from '@/features/projects/projectContext';
import { useServerInfo, useSystemInfo, useUpdateServerConfig } from '@/features/server/queries';
import { useSecuritySettings, useUpdateSecuritySettings } from '@/features/settings/queries';
import { describeError } from '@/lib/errors';
import { formatDuration } from '@/lib/format';

interface SecuritySettingsFormValues {
  captcha_rate_limit_per_minute: number;
  session_ttl_hours: number;
}

interface SecurityNumberFieldProps {
  value?: number;
  onChange?: (value: number | null) => void;
  min: number;
  max: number;
}

function SecurityNumberField({ value, onChange, min, max }: SecurityNumberFieldProps) {
  return (
    <InputNumber<number>
      min={min}
      max={max}
      precision={0}
      value={value}
      onChange={onChange}
      style={{ width: 220 }}
    />
  );
}

function sessionTtlHours(seconds: number): number {
  return Math.min(720, Math.max(1, Math.round(seconds / 3600)));
}

export function SystemInfoPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { user } = useAuth();
  const { project } = useProjectContext();
  const systemQuery = useSystemInfo();
  const serverQuery = useServerInfo();
  const updateConfigMutation = useUpdateServerConfig();
  const [securityForm] = Form.useForm<SecuritySettingsFormValues>();
  const isAdmin = user?.role === 'admin';
  const securityQuery = useSecuritySettings(isAdmin);
  const updateSecurityMutation = useUpdateSecuritySettings();
  const [configOpen, setConfigOpen] = useState(false);
  const system = systemQuery.data;
  const server = serverQuery.data;
  const security = securityQuery.data;

  useEffect(() => {
    if (security) {
      securityForm.setFieldsValue({
        captcha_rate_limit_per_minute: security.captcha_rate_limit_per_minute,
        session_ttl_hours: sessionTtlHours(security.session_ttl_secs),
      });
    }
  }, [security, securityForm]);

  const handleSecuritySubmit = async (values: SecuritySettingsFormValues) => {
    try {
      await updateSecurityMutation.mutateAsync({
        captcha_rate_limit_per_minute: values.captcha_rate_limit_per_minute,
        session_ttl_secs: values.session_ttl_hours * 3600,
      });
      message.success(t('settings.securitySettingsSaved'));
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
      throw error;
    }
  };

  const handleConfigSubmit = async (values: { config: Record<string, string> }) => {
    try {
      await updateConfigMutation.mutateAsync(values.config);
      message.success(t('settings.serverConfigUpdateSuccess'));
      setConfigOpen(false);
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
      throw error;
    }
  };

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
          value: (
            <span className="mono">{system.backend_url || t('settings.backendNotConfigured')}</span>
          ),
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
          span: 'filled',
        },
        {
          key: 'clientCert',
          label: t('settings.clientCertFingerprint'),
          value: fingerprintValue(system.client_cert_fingerprint),
          span: 'filled',
        },
      ]
    : [];

  const environment = server?.environment;
  // Incus 6.0 返回的存储驱动字段首字母大写（Name/Version/Remote），此处兼容两种命名。
  const storageDrivers =
    environment?.storage_supported_drivers
      ?.map((driver) => {
        const raw = driver as unknown as { name?: string; Name?: string };
        return raw.name ?? raw.Name ?? '';
      })
      .filter(Boolean)
      .join(', ') ?? '';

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
          value: storageDrivers || '—',
          span: 'filled',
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
        {isAdmin ? (
          <Card className="apple-card" title={t('settings.securityTitle')}>
            <QueryBoundary
              isLoading={securityQuery.isLoading}
              isError={securityQuery.isError}
              error={securityQuery.error}
              onRetry={() => void securityQuery.refetch()}
            >
              <Form<SecuritySettingsFormValues>
                form={securityForm}
                layout="horizontal"
                labelCol={{ flex: '240px' }}
                wrapperCol={{ flex: 1 }}
                initialValues={{
                  captcha_rate_limit_per_minute: security?.captcha_rate_limit_per_minute ?? 30,
                  session_ttl_hours: sessionTtlHours(security?.session_ttl_secs ?? 86_400),
                }}
                onFinish={(values) => void handleSecuritySubmit(values)}
              >
                <Form.Item
                  name="captcha_rate_limit_per_minute"
                  label={t('settings.captchaRateLimit')}
                  extra={t('settings.captchaRateLimitHint')}
                  rules={[
                    { required: true, message: t('settings.captchaRateLimitInvalid') },
                    {
                      type: 'number',
                      min: 1,
                      max: 600,
                      message: t('settings.captchaRateLimitInvalid'),
                    },
                  ]}
                >
                  <SecurityNumberField min={1} max={600} />
                </Form.Item>
                <Form.Item
                  name="session_ttl_hours"
                  label={t('settings.sessionTtlSetting')}
                  extra={t('settings.sessionTtlSettingHint')}
                  rules={[
                    { required: true, message: t('settings.sessionTtlSettingInvalid') },
                    {
                      type: 'number',
                      min: 1,
                      max: 720,
                      message: t('settings.sessionTtlSettingInvalid'),
                    },
                  ]}
                >
                  <SecurityNumberField min={1} max={720} />
                </Form.Item>
                <Form.Item label=" " colon={false}>
                  <Button
                    type="primary"
                    htmlType="submit"
                    loading={updateSecurityMutation.isPending}
                  >
                    {t('settings.saveSecuritySettings')}
                  </Button>
                </Form.Item>
              </Form>
            </QueryBoundary>
          </Card>
        ) : null}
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
        <Card
          className="apple-card"
          title={t('settings.serverConfig')}
          extra={
            isAdmin && server ? (
              <Button size="small" icon={<EditOutlined />} onClick={() => setConfigOpen(true)}>
                {t('common.edit')}
              </Button>
            ) : null
          }
        >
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
      {isAdmin ? (
        <ConfigMapModal
          open={configOpen}
          title={t('settings.serverConfigEditTitle')}
          config={server?.config}
          saving={updateConfigMutation.isPending}
          onCancel={() => setConfigOpen(false)}
          onSubmit={handleConfigSubmit}
        />
      ) : null}
    </>
  );
}
