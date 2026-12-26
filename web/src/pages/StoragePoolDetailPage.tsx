import { DeleteOutlined } from '@ant-design/icons';
import { App, Button, Card, Popconfirm } from 'antd';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';

import { ConfigKeyValues } from '@/components/ui/ConfigKeyValues';
import { KeyValueGrid } from '@/components/ui/KeyValueGrid';
import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import { PoolResourcesCard } from '@/features/storage/components/PoolCapacity';
import { VolumeTableCard } from '@/features/storage/components/VolumeTableCard';
import { useDeleteStoragePool, useStoragePool } from '@/features/storage/queries';
import { describeError } from '@/lib/errors';

export function StoragePoolDetailPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { pool = '' } = useParams();
  const { project } = useProjectContext();
  const poolQuery = useStoragePool(project, pool);
  const deletePoolMutation = useDeleteStoragePool();
  const poolData = poolQuery.data;

  const handleDeletePool = () => {
    deletePoolMutation.mutate(pool, {
      onSuccess: () => {
        message.success(t('storage.poolDeleteSuccess'));
        navigate('/storage/pools');
      },
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  return (
    <>
      <PageHeader
        backTo="/storage/pools"
        backLabel={t('storage.detailBack')}
        title={poolData?.name ?? pool}
        subtitle={poolData ? `${poolData.driver} · ${t('storage.detailTitle')}` : undefined}
        extra={
          poolData ? (
            <Popconfirm
              title={t('storage.poolDeleteConfirmTitle')}
              description={t('storage.poolDeleteConfirmDesc', { name: pool })}
              okText={t('common.delete')}
              cancelText={t('common.cancel')}
              okButtonProps={{ danger: true, loading: deletePoolMutation.isPending }}
              onConfirm={handleDeletePool}
            >
              <Button danger icon={<DeleteOutlined />}>
                {t('storage.poolDelete')}
              </Button>
            </Popconfirm>
          ) : null
        }
      />
      <QueryBoundary
        isLoading={poolQuery.isLoading}
        isError={poolQuery.isError}
        error={poolQuery.error}
        onRetry={() => void poolQuery.refetch()}
      >
        {poolData ? (
          <div className="detail-stack">
            <div className="overview-columns">
              <Card className="apple-card" title={t('storage.poolInfo')}>
                <KeyValueGrid
                  items={[
                    { key: 'name', label: t('storage.poolName'), value: poolData.name },
                    { key: 'driver', label: t('storage.driver'), value: poolData.driver },
                    {
                      key: 'source',
                      label: t('storage.poolSource'),
                      value: poolData.config?.source ?? '—',
                    },
                    { key: 'status', label: t('networks.status'), value: poolData.status ?? '—' },
                  ]}
                />
              </Card>
              <Card className="apple-card" title={t('storage.config')}>
                <ConfigKeyValues config={poolData.config} emptyText={t('storage.noConfig')} />
              </Card>
            </div>
            <PoolResourcesCard pool={pool} />
            <VolumeTableCard pool={pool} />
          </div>
        ) : null}
      </QueryBoundary>
    </>
  );
}
