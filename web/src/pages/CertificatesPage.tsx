import { EditOutlined, EyeOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import {
  Alert,
  App,
  Button,
  Card,
  Popconfirm,
  Space,
  Table,
  Tag,
  Tooltip,
  type TableProps,
} from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { BackendCertificatesModal } from '@/features/settings/components/BackendCertificatesModal';
import { BackendProfileModal } from '@/features/settings/components/BackendProfileModal';
import { useBackendProfiles, useDeleteBackendProfile } from '@/features/settings/queries';
import { describeError } from '@/lib/errors';
import type { BackendProfile } from '@/shared/types/app';

export function CertificatesPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const profilesQuery = useBackendProfiles();
  const deleteProfileMutation = useDeleteBackendProfile();
  const [profileOpen, setProfileOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<BackendProfile | null>(null);
  const [certOpen, setCertOpen] = useState(false);
  const [certProfile, setCertProfile] = useState<BackendProfile | null>(null);
  const profiles = profilesQuery.data ?? [];

  const handleDeleteProfile = (id: string) => {
    deleteProfileMutation.mutate(id, {
      onSuccess: () => message.success(t('certificates.deleteApiSuccess')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const profileColumns: TableProps<BackendProfile>['columns'] = [
    {
      title: t('certificates.apiAddress'),
      dataIndex: 'backend_url',
      width: 260,
      render: (value: string, record) => (
        <span className="inline-actions">
          <span className="mono">{value}</span>
          {record.active ? (
            <Tag variant="filled" color="blue">
              {t('certificates.active')}
            </Tag>
          ) : null}
        </span>
      ),
    },
    {
      title: t('certificates.clientCert'),
      dataIndex: 'client_cert_fingerprint',
      render: (value: string) => (
        <Tooltip title={value}>
          <span className="fingerprint">{value}</span>
        </Tooltip>
      ),
    },
    {
      title: t('certificates.clientKey'),
      key: 'client_key',
      width: 110,
      render: () => <Tag variant="filled">{t('certificates.configured')}</Tag>,
    },
    {
      title: t('certificates.serverCert'),
      dataIndex: 'server_cert_fingerprint',
      render: (value: string) => (
        <Tooltip title={value}>
          <span className="fingerprint">{value}</span>
        </Tooltip>
      ),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 250,
      render: (_, record) => (
        <Space size={0}>
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => {
              setCertProfile(record);
              setCertOpen(true);
            }}
          >
            {t('certificates.viewCertificates')}
          </Button>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => {
              setEditingProfile(record);
              setProfileOpen(true);
            }}
          >
            {t('common.edit')}
          </Button>
          {record.active ? (
            <Tooltip title={t('certificates.activeProfileHint')}>
              <Button size="small" danger type="link" disabled>
                {t('common.delete')}
              </Button>
            </Tooltip>
          ) : (
            <Popconfirm
              title={t('certificates.deleteApiConfirmTitle')}
              description={t('certificates.deleteApiConfirmDesc', { url: record.backend_url })}
              okText={t('common.delete')}
              cancelText={t('common.cancel')}
              okButtonProps={{ danger: true }}
              onConfirm={() => handleDeleteProfile(record.id)}
            >
              <Button size="small" danger type="link">
                {t('common.delete')}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('certificates.title')}
        subtitle={t('certificates.subtitle')}
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => void profilesQuery.refetch()}>
              {t('common.refresh')}
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingProfile(null);
                setProfileOpen(true);
              }}
            >
              {t('certificates.addApiService')}
            </Button>
          </>
        }
      />
      <div className="detail-stack">
        <Alert type="info" showIcon message={t('certificates.apiProfilesHint')} />
        <Card className="apple-card table-card" title={t('certificates.apiProfilesTitle')}>
          <QueryBoundary
            isLoading={profilesQuery.isLoading}
            isError={profilesQuery.isError}
            error={profilesQuery.error}
            onRetry={() => void profilesQuery.refetch()}
          >
            <Table<BackendProfile>
              rowKey="id"
              dataSource={profiles}
              columns={profileColumns}
              pagination={false}
              scroll={{ x: 1120 }}
              locale={{ emptyText: t('certificates.apiEmpty') }}
            />
          </QueryBoundary>
        </Card>
      </div>
      <BackendProfileModal
        open={profileOpen}
        profile={editingProfile}
        onClose={() => setProfileOpen(false)}
      />
      <BackendCertificatesModal
        open={certOpen}
        profile={certProfile}
        onClose={() => setCertOpen(false)}
      />
    </>
  );
}
