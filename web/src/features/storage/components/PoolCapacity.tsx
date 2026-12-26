import { Card, Progress, Spin } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useProjectContext } from '@/features/projects/projectContext';
import { formatBytes, formatPercent, percentOf } from '@/lib/format';
import type { LxdStoragePoolResources } from '@/shared/types/storage';

import { useStoragePoolResources } from '../queries';

function sumSpace(resources: LxdStoragePoolResources[]) {
  let total = 0;
  let used = 0;
  let hasUsed = false;
  let hasTotal = false;
  for (const item of resources) {
    if (typeof item.space?.total === 'number') {
      total += item.space.total;
      hasTotal = true;
    }
    if (typeof item.space?.used === 'number') {
      used += item.space.used;
      hasUsed = true;
    }
  }
  if (!hasTotal || total <= 0) {
    return null;
  }
  return { used: hasUsed ? used : undefined, total };
}

function formatCount(value?: number): string {
  if (value === undefined || value === null || Number.isNaN(value)) {
    return '—';
  }
  return value.toLocaleString();
}

function UsageProgress({ percent }: { percent: number }) {
  return (
    <Progress percent={Math.round(percent * 10) / 10} showInfo={false} size="small" />
  );
}

interface UsageLineProps {
  label: string;
  used?: number;
  total?: number;
  kind: 'bytes' | 'count';
}

function UsageLine({ label, used, total, kind }: UsageLineProps) {
  const format = kind === 'bytes' ? formatBytes : formatCount;
  const percent = used === undefined ? undefined : percentOf(used, total);
  return (
    <div className="usage-line">
      <div className="usage-line-head">
        <span className="usage-line-label">{label}</span>
        <span className="usage-line-value">
          {format(used)} / {format(total)}
          <span className="usage-line-percent">{formatPercent(percent)}</span>
        </span>
      </div>
      <UsageProgress percent={percent ?? 0} />
    </div>
  );
}

/** 存储池列表中的容量单元格：展示已用 / 总量与百分比进度条。 */
export function PoolCapacityCell({ pool }: { pool: string }) {
  const { project } = useProjectContext();
  const resourcesQuery = useStoragePoolResources(project, pool);
  const space = useMemo(() => sumSpace(resourcesQuery.data ?? []), [resourcesQuery.data]);

  if (resourcesQuery.isLoading) {
    return <Spin size="small" />;
  }
  if (resourcesQuery.isError || !space) {
    return <span className="usage-empty">—</span>;
  }
  const percent = space.used === undefined ? undefined : percentOf(space.used, space.total);
  return (
    <div className="usage-cell">
      <div className="usage-cell-head">
        <span className="usage-cell-value">
          {formatBytes(space.used)} / {formatBytes(space.total)}
        </span>
        <span className="usage-cell-percent">{formatPercent(percent)}</span>
      </div>
      <UsageProgress percent={percent ?? 0} />
    </div>
  );
}

/** 存储池详情中的容量卡片：展示空间与索引节点用量，集群模式下按成员分组。 */
export function PoolResourcesCard({ pool }: { pool: string }) {
  const { t } = useTranslation();
  const { project } = useProjectContext();
  const resourcesQuery = useStoragePoolResources(project, pool);
  const resources = resourcesQuery.data ?? [];
  const showMembers = resources.length > 1;

  return (
    <Card className="apple-card" title={t('storage.capacity')}>
      {resourcesQuery.isLoading ? (
        <Spin size="small" />
      ) : resourcesQuery.isError ? (
        <span className="usage-empty">{t('common.loadingError')}</span>
      ) : resources.length === 0 ? (
        <span className="usage-empty">—</span>
      ) : (
        <div className="usage-list">
          {resources.map((item) => (
            <div key={item.memberName ?? 'local'} className="usage-group">
              {showMembers ? (
                <div className="usage-member">{item.memberName ?? '—'}</div>
              ) : null}
              <UsageLine
                label={t('storage.space')}
                used={item.space?.used}
                total={item.space?.total}
                kind="bytes"
              />
              <UsageLine
                label={t('storage.inodes')}
                used={item.inodes?.used}
                total={item.inodes?.total}
                kind="count"
              />
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
