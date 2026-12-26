import { Card, Progress, Tag } from 'antd';
import { useTranslation } from 'react-i18next';

import { KeyValueGrid, type KeyValueItem } from '@/components/ui/KeyValueGrid';
import { StatusTag } from '@/components/ui/StatusTag';
import { formatBytes, formatCpuSeconds, formatDate, formatPercent, percentOf } from '@/lib/format';
import type { LxdInstance } from '@/shared/types/instance';

export function InstanceOverview({ instance }: { instance: LxdInstance }) {
  const { t } = useTranslation();
  const state = instance.state;
  const memory = state?.memory;
  const disk = state?.disk?.root;
  const networks = Object.entries(state?.network ?? {});

  const basicItems: KeyValueItem[] = [
    { key: 'name', label: t('instances.name'), value: instance.name },
    { key: 'status', label: t('instances.status'), value: <StatusTag status={instance.status} /> },
    {
      key: 'type',
      label: t('instances.type'),
      value: (
        <Tag variant="filled">
          {instance.type === 'virtual-machine'
            ? t('instances.typeVm')
            : t('instances.typeContainer')}
        </Tag>
      ),
    },
    { key: 'project', label: t('common.project'), value: instance.project },
    { key: 'arch', label: t('instances.architecture'), value: instance.architecture },
    { key: 'created', label: t('common.created'), value: formatDate(instance.created_at) },
    {
      key: 'ephemeral',
      label: t('instances.ephemeral'),
      value: instance.ephemeral ? t('common.yes') : t('common.no'),
    },
    { key: 'profiles', label: t('instances.profiles'), value: instance.profiles.join(', ') || '—' },
    {
      key: 'imageDesc',
      label: t('instances.imageDesc'),
      value: instance.config['image.description'] ?? '—',
    },
  ];

  const osItems: KeyValueItem[] = [
    { key: 'os', label: t('instances.os'), value: state?.os_info?.os || '—' },
    { key: 'osVersion', label: t('instances.osVersion'), value: state?.os_info?.os_version || '—' },
    { key: 'pid', label: t('instances.pid'), value: state?.pid ? String(state.pid) : '—' },
    {
      key: 'processes',
      label: t('instances.processes'),
      value: state?.processes !== undefined ? String(state.processes) : '—',
    },
    { key: 'cpu', label: t('instances.cpu'), value: formatCpuSeconds(state?.cpu?.usage) },
    { key: 'location', label: t('instances.location'), value: instance.location || '—' },
  ];

  const stateItems: KeyValueItem[] = [
    {
      key: 'status',
      label: t('instances.status'),
      value: <StatusTag status={state?.status ?? instance.status} />,
    },
    {
      key: 'memory',
      label: t('instances.memoryUsage'),
      value: memory ? (
        <div className="progress-row">
          <Progress
            percent={Math.round(percentOf(memory.usage, memory.total))}
            size="small"
            showInfo={false}
          />
          <span className="mono">
            {formatBytes(memory.usage)} / {formatBytes(memory.total)}
          </span>
        </div>
      ) : (
        '—'
      ),
    },
    {
      key: 'disk',
      label: t('instances.diskRoot'),
      value: disk ? (
        <div className="progress-row">
          <Progress
            percent={Math.round(percentOf(disk.usage, disk.total))}
            size="small"
            showInfo={false}
          />
          <span className="mono">
            {formatBytes(disk.usage)} / {formatBytes(disk.total)}
          </span>
        </div>
      ) : (
        '—'
      ),
    },
    {
      key: 'memoryPercent',
      label: t('instances.memory'),
      value: memory ? formatPercent(percentOf(memory.usage, memory.total)) : '—',
    },
  ];

  return (
    <div className="detail-stack">
      <div className="overview-columns">
        <Card className="apple-card" title={t('instances.basicInfo')}>
          <KeyValueGrid items={basicItems} />
        </Card>
        <Card className="apple-card" title={t('instances.osInfo')}>
          <KeyValueGrid items={osItems} />
        </Card>
      </div>
      <Card className="apple-card" title={t('instances.stateTitle')}>
        <KeyValueGrid items={stateItems} />
      </Card>
      <Card className="apple-card" title={t('instances.networkAddresses')}>
        {networks.length === 0 ? (
          <span style={{ color: 'var(--text-secondary)' }}>{t('instances.noNetwork')}</span>
        ) : (
          <div className="address-list">
            {networks.map(([iface, network]) => (
              <div key={iface}>
                <strong>{iface}</strong>
                {network.addresses?.length ? (
                  network.addresses.map((address) => (
                    <div key={`${iface}-${address.address}`} className="mono">
                      {address.family} · {address.address}/{address.netmask} · {address.scope}
                    </div>
                  ))
                ) : (
                  <div className="mono">—</div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
