import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { App, Button, Card, Popconfirm, Table, Tag, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import { BucketKeysModal, type BucketRef } from '@/features/storage/components/BucketKeysModal';
import { CreateBucketModal } from '@/features/storage/components/CreateBucketModal';
import { useBuckets, useDeleteBucket } from '@/features/storage/queries';
import { describeError } from '@/lib/errors';
import type { LxdStorageBucket } from '@/shared/types/storage';

export function StorageBucketsPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const bucketsQuery = useBuckets(project);
  const deleteMutation = useDeleteBucket(project);
  const [createOpen, setCreateOpen] = useState(false);
  const [keysBucket, setKeysBucket] = useState<BucketRef | null>(null);

  const handleDelete = (record: LxdStorageBucket) => {
    deleteMutation.mutate(
      { pool: record.pool, bucket: record.name },
      {
        onSuccess: () => message.success(t('storage.bucketDeleteSuccess')),
        onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
      },
    );
  };

  const columns: TableProps<LxdStorageBucket>['columns'] = [
    {
      title: t('storage.bucketName'),
      dataIndex: 'name',
      render: (value: string) => <span className="mono">{value}</span>,
    },
    {
      title: t('storage.bucketPool'),
      dataIndex: 'pool',
      width: 130,
      render: (pool: string) => <Tag variant="filled">{pool}</Tag>,
    },
    {
      title: t('common.description'),
      dataIndex: 'description',
      render: (value?: string) => value || '—',
    },
    {
      title: t('storage.bucketS3Url'),
      dataIndex: 's3_url',
      render: (value?: string) => <span className="mono">{value || '—'}</span>,
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 170,
      render: (_, record) => (
        <div className="inline-actions">
          <Button
            size="small"
            type="link"
            onClick={() => setKeysBucket({ name: record.name, pool: record.pool })}
          >
            {t('storage.bucketKeys')}
          </Button>
          <Popconfirm
            title={t('storage.bucketDeleteConfirmTitle')}
            description={t('storage.bucketDeleteConfirmDesc', { name: record.name })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record)}
          >
            <Button size="small" danger type="link">
              {t('storage.bucketDelete')}
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('storage.bucketsTitle')}
        subtitle={t('storage.bucketsSubtitle')}
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => void bucketsQuery.refetch()}>
              {t('common.refresh')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
              {t('storage.bucketCreate')}
            </Button>
          </>
        }
      />
      <Card className="apple-card table-card">
        <QueryBoundary
          isLoading={bucketsQuery.isLoading}
          isError={bucketsQuery.isError}
          error={bucketsQuery.error}
          onRetry={() => void bucketsQuery.refetch()}
        >
          <Table<LxdStorageBucket>
            rowKey={(record) => `${record.pool}-${record.name}`}
            dataSource={bucketsQuery.data ?? []}
            columns={columns}
            pagination={false}
            locale={{ emptyText: t('storage.bucketEmpty') }}
          />
        </QueryBoundary>
      </Card>
      <CreateBucketModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <BucketKeysModal bucket={keysBucket} onClose={() => setKeysBucket(null)} />
    </>
  );
}
