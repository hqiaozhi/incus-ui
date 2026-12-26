import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, App, Button, Card, Popconfirm, Table, Tag, Tooltip, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { AddCertificateModal } from '@/features/certificates/components/AddCertificateModal';
import { normalizeFingerprint } from '@/features/certificates/pem';
import { useCertificates, useDeleteCertificate } from '@/features/certificates/queries';
import { useSystemInfo } from '@/features/server/queries';
import { describeError } from '@/lib/errors';
import type { LxdCertificate } from '@/shared/types/certificate';

export function CertificatesPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const certificatesQuery = useCertificates();
  const systemQuery = useSystemInfo();
  const deleteMutation = useDeleteCertificate();
  const [open, setOpen] = useState(false);
  const activeFingerprint = normalizeFingerprint(systemQuery.data?.client_cert_fingerprint);

  const handleDelete = (fingerprint: string) => {
    deleteMutation.mutate(fingerprint, {
      onSuccess: () => message.success(t('certificates.deleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const columns: TableProps<LxdCertificate>['columns'] = [
    {
      title: t('certificates.name'),
      dataIndex: 'name',
      render: (value: string, record) => (
        <span className="inline-actions">
          <span>{value}</span>
          {normalizeFingerprint(record.fingerprint) === activeFingerprint ? (
            <Tag variant="filled" color="blue">
              {t('certificates.active')}
            </Tag>
          ) : null}
        </span>
      ),
    },
    {
      title: t('certificates.type'),
      dataIndex: 'type',
      width: 100,
      render: (value: string) => <Tag variant="filled">{value}</Tag>,
    },
    {
      title: t('certificates.restricted'),
      dataIndex: 'restricted',
      width: 120,
      render: (value: boolean, record) => (
        <div className="address-list">
          <span>{value ? t('common.yes') : t('common.no')}</span>
          {value && record.projects?.length ? (
            <span className="mono">{record.projects.join(', ')}</span>
          ) : null}
        </div>
      ),
    },
    {
      title: t('certificates.fingerprint'),
      dataIndex: 'fingerprint',
      render: (value: string) => (
        <Tooltip title={value}>
          <span className="fingerprint">{value}</span>
        </Tooltip>
      ),
    },
    {
      title: t('common.description'),
      dataIndex: 'description',
      render: (value?: string) => value || '—',
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 100,
      render: (_, record) => {
        const isActive = normalizeFingerprint(record.fingerprint) === activeFingerprint;
        if (isActive) {
          return (
            <Tooltip title={t('certificates.activeHint')}>
              <Button size="small" danger type="link" disabled>
                {t('certificates.delete')}
              </Button>
            </Tooltip>
          );
        }
        return (
          <Popconfirm
            title={t('certificates.deleteConfirmTitle')}
            description={t('certificates.deleteConfirmDesc', { name: record.name })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record.fingerprint)}
          >
            <Button size="small" danger type="link">
              {t('certificates.delete')}
            </Button>
          </Popconfirm>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader
        title={t('certificates.title')}
        subtitle={t('certificates.subtitle')}
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => void certificatesQuery.refetch()}>
              {t('common.refresh')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
              {t('certificates.add')}
            </Button>
          </>
        }
      />
      <div className="detail-stack">
        <Alert type="warning" showIcon message={t('certificates.warning')} />
        <Card className="apple-card table-card">
          <QueryBoundary
            isLoading={certificatesQuery.isLoading}
            isError={certificatesQuery.isError}
            error={certificatesQuery.error}
            onRetry={() => void certificatesQuery.refetch()}
          >
            <Table<LxdCertificate>
              rowKey="fingerprint"
              dataSource={certificatesQuery.data ?? []}
              columns={columns}
              pagination={false}
              locale={{ emptyText: t('certificates.empty') }}
            />
          </QueryBoundary>
        </Card>
      </div>
      <AddCertificateModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
