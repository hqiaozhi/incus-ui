import { EditOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { App, Button, Card, Popconfirm, Table, Tag, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfigMapModal } from '@/components/ui/ConfigMapModal';
import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { CreateIntegrationModal } from '@/features/networks/components/CreateIntegrationModal';
import {
  useDeleteIntegration,
  useIntegrations,
  useUpdateIntegration,
} from '@/features/networks/zonesQueries';
import { describeError } from '@/lib/errors';
import type { LxdNetworkIntegration } from '@/shared/types/network';

export function NetworkIntegrationsPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const integrationsQuery = useIntegrations();
  const deleteMutation = useDeleteIntegration();
  const [createOpen, setCreateOpen] = useState(false);
  const [editingIntegration, setEditingIntegration] = useState<LxdNetworkIntegration | null>(
    null,
  );
  const updateMutation = useUpdateIntegration();

  const handleEdit = async (values: { description?: string; config: Record<string, string> }) => {
    if (!editingIntegration) {
      return;
    }
    try {
      await updateMutation.mutateAsync({
        name: editingIntegration.name,
        input: { description: values.description, config: values.config },
      });
      message.success(t('networks.integrationUpdateSuccess'));
      setEditingIntegration(null);
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
      throw error;
    }
  };

  const handleDelete = (name: string) => {
    deleteMutation.mutate(name, {
      onSuccess: () => message.success(t('networks.integrationDeleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const columns: TableProps<LxdNetworkIntegration>['columns'] = [
    {
      title: t('networks.integrationName'),
      dataIndex: 'name',
      render: (value: string) => <span className="mono">{value}</span>,
    },
    {
      title: t('networks.integrationType'),
      dataIndex: 'type',
      width: 110,
      render: (value: string) => <Tag variant="filled">{value}</Tag>,
    },
    {
      title: t('common.description'),
      dataIndex: 'description',
      render: (value?: string) => value || '—',
    },
    {
      title: t('networks.usedBy'),
      dataIndex: 'used_by',
      width: 100,
      render: (value?: string[]) => value?.length ?? 0,
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 150,
      render: (_, record) => (
        <div className="inline-actions">
          <Button
            size="small"
            type="link"
            icon={<EditOutlined />}
            onClick={() => setEditingIntegration(record)}
          >
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={t('networks.integrationDeleteConfirmTitle')}
            description={t('networks.integrationDeleteConfirmDesc', { name: record.name })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record.name)}
          >
            <Button size="small" danger type="link">
              {t('common.delete')}
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('networks.integrationsTitle')}
        subtitle={t('networks.integrationsSubtitle')}
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => void integrationsQuery.refetch()}>
              {t('common.refresh')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
              {t('networks.integrationCreate')}
            </Button>
          </>
        }
      />
      <Card className="apple-card">
        <QueryBoundary
          isLoading={integrationsQuery.isLoading}
          isError={integrationsQuery.isError}
          error={integrationsQuery.error}
          onRetry={() => void integrationsQuery.refetch()}
        >
          <Table<LxdNetworkIntegration>
            rowKey="name"
            size="middle"
            pagination={false}
            dataSource={integrationsQuery.data ?? []}
            columns={columns}
            locale={{ emptyText: t('networks.integrationEmpty') }}
          />
        </QueryBoundary>
      </Card>
      <CreateIntegrationModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <ConfigMapModal
        open={Boolean(editingIntegration)}
        title={t('networks.integrationEditTitle')}
        description={editingIntegration?.description ?? ''}
        showDescription
        config={editingIntegration?.config}
        saving={updateMutation.isPending}
        onCancel={() => setEditingIntegration(null)}
        onSubmit={handleEdit}
      />
    </>
  );
}
