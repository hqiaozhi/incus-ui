import { ApiOutlined, SaveOutlined } from '@ant-design/icons';
import { Alert, App, Button, Card, Form, Input, Tag } from 'antd';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { KeyValueGrid } from '@/components/ui/KeyValueGrid';
import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import {
  useBackendSettings,
  useTestBackendConnection,
  useUpdateBackendSettings,
} from '@/features/settings/queries';
import { describeError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import type { BackendTestResult, UpdateBackendPayload } from '@/shared/types/app';

interface BackendFormValues {
  backend_url: string;
  client_cert_pem?: string;
  client_key_pem?: string;
  server_cert_pem?: string;
}

function toPayload(values: BackendFormValues): UpdateBackendPayload {
  const payload: UpdateBackendPayload = { backend_url: values.backend_url.trim() };
  const cert = values.client_cert_pem?.trim();
  const key = values.client_key_pem?.trim();
  const server = values.server_cert_pem?.trim();
  if (cert) payload.client_cert_pem = cert;
  if (key) payload.client_key_pem = key;
  if (server) payload.server_cert_pem = server;
  return payload;
}

export function BackendSettingsPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<BackendFormValues>();
  const settingsQuery = useBackendSettings();
  const updateMutation = useUpdateBackendSettings();
  const testMutation = useTestBackendConnection();
  const [testResult, setTestResult] = useState<BackendTestResult | null>(null);
  const settings = settingsQuery.data;
  const missingCerts = settings?.cert_source === 'none';

  useEffect(() => {
    if (settings) {
      form.setFieldValue('backend_url', settings.backend_url);
    }
  }, [settings, form]);

  const handleSave = async (values: BackendFormValues) => {
    try {
      await updateMutation.mutateAsync(toPayload(values));
      message.success(t('settings.saveSuccess'));
      form.setFieldsValue({ client_cert_pem: '', client_key_pem: '', server_cert_pem: '' });
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  const handleTest = async () => {
    try {
      const result = await testMutation.mutateAsync();
      setTestResult(result);
      if (result.ok) {
        message.success(t('settings.testSuccess', { version: result.server_version ?? '—' }));
      } else {
        message.error(t('settings.testFailed', { error: result.error ?? '' }));
      }
    } catch (error) {
      const text = describeError(error, t, 'common.operationFailed');
      setTestResult({ ok: false, status: null, server_version: null, error: text });
      message.error(t('settings.testFailed', { error: text }));
    }
  };

  return (
    <>
      <PageHeader
        title={t('settings.backendTitle')}
        subtitle={t('settings.backendSubtitle')}
        extra={
          <Button
            icon={<ApiOutlined />}
            loading={testMutation.isPending}
            onClick={() => void handleTest()}
          >
            {t('settings.testConnection')}
          </Button>
        }
      />
      <div className="detail-stack">
        {missingCerts ? (
          <Alert type="warning" showIcon message={t('settings.certsMissingHint')} />
        ) : null}
        {testResult ? (
          <Alert
            type={testResult.ok ? 'success' : 'error'}
            showIcon
            message={
              testResult.ok
                ? t('settings.testSuccess', { version: testResult.server_version ?? '—' })
                : t('settings.testFailed', { error: testResult.error ?? '' })
            }
            closable
            onClose={() => setTestResult(null)}
          />
        ) : null}
        <Card className="apple-card" title={t('settings.currentBackend')}>
          <QueryBoundary
            isLoading={settingsQuery.isLoading}
            isError={settingsQuery.isError}
            error={settingsQuery.error}
            onRetry={() => void settingsQuery.refetch()}
          >
            <KeyValueGrid
              items={
                settings
                  ? [
                      {
                        key: 'url',
                        label: t('settings.backendUrl'),
                        value: (
                          <span className="mono">
                            {settings.backend_url || t('settings.backendNotConfigured')}
                          </span>
                        ),
                      },
                      {
                        key: 'source',
                        label: t('settings.certSource'),
                        value: (
                          <Tag
                            variant="filled"
                            color={
                              settings.cert_source === 'stored'
                                ? 'blue'
                                : settings.cert_source === 'none'
                                  ? 'orange'
                                  : 'default'
                            }
                          >
                            {settings.cert_source === 'stored'
                              ? t('settings.certSourceStored')
                              : settings.cert_source === 'none'
                                ? t('settings.certSourceNone')
                                : t('settings.certSourceFile')}
                          </Tag>
                        ),
                      },
                      {
                        key: 'serverCert',
                        label: t('settings.serverCertFingerprint'),
                        value: (
                          <span className="fingerprint">{settings.server_cert_fingerprint}</span>
                        ),
                        span: 2,
                      },
                      {
                        key: 'clientCert',
                        label: t('settings.clientCertFingerprint'),
                        value: (
                          <span className="fingerprint">{settings.client_cert_fingerprint}</span>
                        ),
                        span: 2,
                      },
                      {
                        key: 'updated',
                        label: t('settings.updatedAt'),
                        value: formatDate(settings.updated_at),
                        span: 2,
                      },
                    ]
                  : []
              }
            />
          </QueryBoundary>
        </Card>
        <Card className="apple-card" title={t('settings.editBackend')}>
          <Form<BackendFormValues>
            form={form}
            layout="vertical"
            requiredMark={false}
            onFinish={(values) => void handleSave(values)}
          >
            <Form.Item
              name="backend_url"
              label={t('settings.backendUrl')}
              rules={[
                { required: true, message: t('settings.backendUrlRequired') },
                { pattern: /^https?:\/\/.+/, message: t('settings.backendUrlInvalid') },
              ]}
            >
              <Input placeholder={t('settings.backendUrlPlaceholder')} />
            </Form.Item>
            <Form.Item
              name="client_cert_pem"
              label={t('settings.clientCertPem')}
              rules={
                missingCerts ? [{ required: true, message: t('settings.certRequired') }] : undefined
              }
            >
              <Input.TextArea
                rows={4}
                placeholder={t(
                  missingCerts ? 'settings.pemUploadPlaceholder' : 'settings.pemPlaceholder',
                )}
              />
            </Form.Item>
            <Form.Item
              name="client_key_pem"
              label={t('settings.clientKeyPem')}
              rules={
                missingCerts ? [{ required: true, message: t('settings.certRequired') }] : undefined
              }
            >
              <Input.TextArea
                rows={4}
                placeholder={t(
                  missingCerts ? 'settings.pemUploadPlaceholder' : 'settings.pemPlaceholder',
                )}
              />
            </Form.Item>
            <Form.Item
              name="server_cert_pem"
              label={t('settings.serverCertPem')}
              rules={
                missingCerts ? [{ required: true, message: t('settings.certRequired') }] : undefined
              }
            >
              <Input.TextArea
                rows={4}
                placeholder={t(
                  missingCerts ? 'settings.pemUploadPlaceholder' : 'settings.pemPlaceholder',
                )}
              />
            </Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={updateMutation.isPending}
            >
              {t('settings.saveBackend')}
            </Button>
          </Form>
        </Card>
      </div>
    </>
  );
}
