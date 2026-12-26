import { ReloadOutlined, UploadOutlined } from '@ant-design/icons';
import { App, Button, Card, Popconfirm, Table, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import { formatDate } from '@/lib/format';

import type { IsoVolume } from '../api';
import { useDeleteIso, useIsoVolumes } from '../queries';
import { UploadIsoModal } from './UploadIsoModal';

export function IsoVolumesPanel() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const isosQuery = useIsoVolumes(project);
  const deleteMutation = useDeleteIso(project);
  const [uploadOpen, setUploadOpen] = useState(false);

  const handleDelete = (volume: IsoVolume) => {
    deleteMutation.mutate(
      { pool: volume.pool, name: volume.name },
      {
        onSuccess: () => message.success(t('images.isoDeleteSuccess')),
        onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
      },
    );
  };

  const columns: TableProps<IsoVolume>['columns'] = [
    {
      title: t('images.isoName'),
      dataIndex: 'name',
      render: (name: string) => <span className="mono">{name}</span>,
    },
    { title: t('images.isoPool'), dataIndex: 'pool', width: 160 },
    {
      title: t('common.created'),
      dataIndex: 'created_at',
      width: 170,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 100,
      render: (_, record) => (
        <Popconfirm
          title={t('images.isoDeleteConfirmTitle')}
          description={t('images.isoDeleteConfirmDesc', { name: record.name })}
          okText={t('common.delete')}
          cancelText={t('common.cancel')}
          okButtonProps={{ danger: true }}
          onConfirm={() => handleDelete(record)}
        >
          <Button size="small" danger type="link" loading={deleteMutation.isPending}>
            {t('images.delete')}
          </Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('images.tabIso')}
        subtitle={t('images.isoSubtitle')}
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => void isosQuery.refetch()}>
              {t('common.refresh')}
            </Button>
            <Button type="primary" icon={<UploadOutlined />} onClick={() => setUploadOpen(true)}>
              {t('images.uploadIso')}
            </Button>
          </>
        }
      />
      <div className="panel-hint">{t('images.isoListHint')}</div>
      <Card className="apple-card table-card">
        <QueryBoundary
          isLoading={isosQuery.isLoading}
          isError={isosQuery.isError}
          error={isosQuery.error}
          onRetry={() => void isosQuery.refetch()}
        >
          <Table<IsoVolume>
            rowKey={(record) => `${record.pool}/${record.name}`}
            dataSource={isosQuery.data ?? []}
            columns={columns}
            pagination={false}
            locale={{ emptyText: t('images.isoEmpty') }}
          />
        </QueryBoundary>
      </Card>
      <UploadIsoModal open={uploadOpen} onClose={() => setUploadOpen(false)} />
    </>
  );
}
