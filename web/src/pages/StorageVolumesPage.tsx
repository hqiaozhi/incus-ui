import { ReloadOutlined } from '@ant-design/icons';
import { Button, Empty, Select } from 'antd';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import { VolumeTableCard } from '@/features/storage/components/VolumeTableCard';
import { useStoragePools } from '@/features/storage/queries';

export function StorageVolumesPage() {
  const { t } = useTranslation();
  const { project } = useProjectContext();
  const poolsQuery = useStoragePools(project);
  const [selectedPool, setSelectedPool] = useState<string>();

  const pools = useMemo(() => poolsQuery.data ?? [], [poolsQuery.data]);
  const effectivePool = selectedPool || pools[0]?.name || '';

  return (
    <>
      <PageHeader
        title={t('storage.volumesTitle')}
        subtitle={t('storage.volumesSubtitle')}
        extra={
          <Button icon={<ReloadOutlined />} onClick={() => void poolsQuery.refetch()}>
            {t('common.refresh')}
          </Button>
        }
      />
      <div className="filter-bar">
        <Select
          aria-label={t('storage.selectPool')}
          placeholder={t('storage.selectPool')}
          value={effectivePool || undefined}
          onChange={(value) => setSelectedPool(value)}
          options={pools.map((pool) => ({
            value: pool.name,
            label: `${pool.name} (${pool.driver})`,
          }))}
        />
      </div>
      <QueryBoundary
        isLoading={poolsQuery.isLoading}
        isError={poolsQuery.isError}
        error={poolsQuery.error}
        onRetry={() => void poolsQuery.refetch()}
      >
        {effectivePool ? (
          <VolumeTableCard pool={effectivePool} />
        ) : (
          <Empty description={t('storage.noPool')} />
        )}
      </QueryBoundary>
    </>
  );
}
