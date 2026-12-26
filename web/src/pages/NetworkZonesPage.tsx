import { EditOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { App, Button, Card, Popconfirm, Table, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfigMapModal } from '@/components/ui/ConfigMapModal';
import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { CreateZoneModal } from '@/features/networks/components/CreateZoneModal';
import { ZoneRecordsModal } from '@/features/networks/components/ZoneRecordsModal';
import { useDeleteZone, useUpdateZone, useZones } from '@/features/networks/zonesQueries';
import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import type { LxdNetworkZone } from '@/shared/types/network';

export function NetworkZonesPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const zonesQuery = useZones(project);
  const deleteMutation = useDeleteZone(project);
  const [createOpen, setCreateOpen] = useState(false);
  const [recordsZone, setRecordsZone] = useState<string | null>(null);
  const [editingZone, setEditingZone] = useState<LxdNetworkZone | null>(null);
  const updateMutation = useUpdateZone(project);

  const handleEdit = async (values: { description?: string; config: Record<string, string> }) => {
    if (!editingZone) {
      return;
    }
    try {
      await updateMutation.mutateAsync({
        name: editingZone.name,
        input: { description: values.description, config: values.config },
      });
      message.success(t('networks.zoneUpdateSuccess'));
      setEditingZone(null);
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
      throw error;
    }
  };

  const handleDelete = (name: string) => {
    deleteMutation.mutate(name, {
      onSuccess: () => message.success(t('networks.zoneDeleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const columns: TableProps<LxdNetworkZone>['columns'] = [
    {
      title: t('networks.zoneName'),
      dataIndex: 'name',
      render: (value: string) => <span className="mono">{value}</span>,
    },
    {
      title: t('common.description'),
      dataIndex: 'description',
      render: (value?: string) => value || '—',
    },
    {
      title: t('common.project'),
      dataIndex: 'project',
      width: 120,
      render: (v?: string) => v ?? project,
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
      width: 220,
      render: (_, record) => (
        <div className="inline-actions">
          <Button
            size="small"
            type="link"
            icon={<EditOutlined />}
            onClick={() => setEditingZone(record)}
          >
            {t('common.edit')}
          </Button>
          <Button size="small" type="link" onClick={() => setRecordsZone(record.name)}>
            {t('networks.zoneRecords')}
          </Button>
          <Popconfirm
            title={t('networks.zoneDeleteConfirmTitle')}
            description={t('networks.zoneDeleteConfirmDesc', { name: record.name })}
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
        title={t('networks.zonesTitle')}
        subtitle={t('networks.zonesSubtitle')}
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => void zonesQuery.refetch()}>
              {t('common.refresh')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
              {t('networks.zoneCreate')}
            </Button>
          </>
        }
      />
      <Card className="apple-card">
        <QueryBoundary
          isLoading={zonesQuery.isLoading}
          isError={zonesQuery.isError}
          error={zonesQuery.error}
          onRetry={() => void zonesQuery.refetch()}
        >
          <Table<LxdNetworkZone>
            rowKey="name"
            size="middle"
            pagination={false}
            dataSource={zonesQuery.data ?? []}
            columns={columns}
            locale={{ emptyText: t('networks.zoneEmpty') }}
          />
        </QueryBoundary>
      </Card>
      <CreateZoneModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <ZoneRecordsModal zone={recordsZone} onClose={() => setRecordsZone(null)} />
      <ConfigMapModal
        open={Boolean(editingZone)}
        title={t('networks.zoneEditTitle')}
        description={editingZone?.description ?? ''}
        showDescription
        config={editingZone?.config}
        saving={updateMutation.isPending}
        onCancel={() => setEditingZone(null)}
        onSubmit={handleEdit}
      />
    </>
  );
}
