import {
  ApiOutlined,
  CheckCircleOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { Alert, App, Button, Card, Empty, Space, Table, Tag, Tooltip, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import {
  useActivateBackendProfile,
  useBackendProfiles,
  useTestBackendProfile,
} from '@/features/settings/queries';
import { describeError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import type { BackendProfile, BackendTestResult } from '@/shared/types/app';

export function BackendSettingsPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const profilesQuery = useBackendProfiles();
  const activateMutation = useActivateBackendProfile();
  const testMutation = useTestBackendProfile();
  const [testResult, setTestResult] = useState<BackendTestResult | null>(null);
  const profiles = profilesQuery.data ?? [];

  const handleActivate = (profile: BackendProfile) => {
    activateMutation.mutate(profile.id, {
      onSuccess: (updated) => {
        setTestResult(null);
        message.success(t('settings.activateSuccess', { url: updated.backend_url }));
      },
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const handleTest = (profile: BackendProfile) => {
    testMutation.mutate(profile.id, {
      onSuccess: (result) => {
        setTestResult(result);
        if (result.ok) {
          message.success(t('settings.testSuccess', { version: result.server_version ?? '—' }));
        } else {
          message.error(t('settings.testFailed', { error: result.error ?? '' }));
        }
      },
      onError: (error) => {
        const text = describeError(error, t, 'common.operationFailed');
        setTestResult({ ok: false, status: null, server_version: null, error: text });
        message.error(t('settings.testFailed', { error: text }));
      },
    });
  };

  const columns: TableProps<BackendProfile>['columns'] = [
    {
      title: t('settings.apiAddress'),
      dataIndex: 'backend_url',
      render: (value: string, record) => (
        <span className="inline-actions">
          <span className="mono">{value}</span>
          {record.active ? (
            <Tag variant="filled" color="blue">
              {t('settings.activeProfile')}
            </Tag>
          ) : null}
        </span>
      ),
    },
    {
      title: t('settings.clientCertFingerprint'),
      dataIndex: 'client_cert_fingerprint',
      render: (value: string) => (
        <Tooltip title={value}>
          <span className="fingerprint">{value}</span>
        </Tooltip>
      ),
    },
    {
      title: t('settings.serverCertFingerprint'),
      dataIndex: 'server_cert_fingerprint',
      render: (value: string) => (
        <Tooltip title={value}>
          <span className="fingerprint">{value}</span>
        </Tooltip>
      ),
    },
    {
      title: t('settings.updatedAt'),
      dataIndex: 'updated_at',
      width: 190,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 250,
      render: (_, record) => (
        <Space size={4}>
          {record.active ? (
            <Button type="primary" size="small" icon={<CheckCircleOutlined />} disabled>
              {t('settings.activated')}
            </Button>
          ) : (
            <Button
              type="primary"
              size="small"
              icon={<ThunderboltOutlined />}
              loading={activateMutation.isPending && activateMutation.variables === record.id}
              onClick={() => handleActivate(record)}
            >
              {t('settings.activate')}
            </Button>
          )}
          <Button
            size="small"
            icon={<ApiOutlined />}
            loading={testMutation.isPending && testMutation.variables === record.id}
            onClick={() => handleTest(record)}
          >
            {t('settings.testConnection')}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('settings.backendTitle')}
        subtitle={t('settings.backendSubtitle')}
        extra={
          <Space>
            <Button
              icon={<SafetyCertificateOutlined />}
              onClick={() => navigate('/settings/certs')}
            >
              {t('settings.manageCertificates')}
            </Button>
            <Button icon={<ReloadOutlined />} onClick={() => void profilesQuery.refetch()}>
              {t('common.refresh')}
            </Button>
          </Space>
        }
      />
      <div className="detail-stack">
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
        <Card className="apple-card table-card" title={t('settings.apiProfilesTitle')}>
          <QueryBoundary
            isLoading={profilesQuery.isLoading}
            isError={profilesQuery.isError}
            error={profilesQuery.error}
            onRetry={() => void profilesQuery.refetch()}
          >
            {profiles.length === 0 ? (
              <Empty description={t('settings.noBackends')}>
                <Button
                  type="primary"
                  icon={<SafetyCertificateOutlined />}
                  onClick={() => navigate('/settings/certs')}
                >
                  {t('settings.goCertificates')}
                </Button>
              </Empty>
            ) : (
              <Table<BackendProfile>
                rowKey="id"
                dataSource={profiles}
                columns={columns}
                pagination={false}
                scroll={{ x: 960 }}
              />
            )}
          </QueryBoundary>
        </Card>
      </div>
    </>
  );
}
