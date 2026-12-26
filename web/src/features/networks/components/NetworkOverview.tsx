import { Card } from 'antd';
import { useTranslation } from 'react-i18next';

import { ConfigKeyValues } from '@/components/ui/ConfigKeyValues';
import { KeyValueGrid } from '@/components/ui/KeyValueGrid';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { formatBytes } from '@/lib/format';
import type { LxdNetwork } from '@/shared/types/network';

import { useNetworkState } from '../queries';

interface NetworkOverviewProps {
  network: LxdNetwork;
  project: string;
}

export function NetworkOverview({ network, project }: NetworkOverviewProps) {
  const { t } = useTranslation();
  const stateQuery = useNetworkState(project, network.name);
  const state = stateQuery.data;

  const addresses = (state?.addresses ?? [])
    .map((item) => `${item.address}/${item.netmask}`)
    .join(' · ');
  const bridgeInfo = state?.bridge
    ? [
        state.bridge.id,
        `${t('networks.bridgeStp')}: ${state.bridge.stp ? t('common.yes') : t('common.no')}`,
        state.bridge.upper_devices.join(', ') || '—',
      ].join(' · ')
    : '—';

  const stateItems = state
    ? [
        { key: 'addresses', label: t('networks.stateAddresses'), value: addresses || '—' },
        { key: 'state', label: t('networks.status'), value: state.state || '—' },
        { key: 'mtu', label: t('networks.stateMtu'), value: String(state.mtu ?? '—') },
        {
          key: 'hwaddr',
          label: t('networks.stateHwaddr'),
          value: <span className="mono">{state.hwaddr || '—'}</span>,
        },
        { key: 'bridge', label: t('networks.stateBridge'), value: bridgeInfo },
        {
          key: 'rx',
          label: t('networks.bytesReceived'),
          value: formatBytes(state.counters?.bytes_received),
        },
        {
          key: 'tx',
          label: t('networks.bytesSent'),
          value: formatBytes(state.counters?.bytes_sent),
        },
        {
          key: 'pktsRx',
          label: t('networks.packetsReceived'),
          value: state.counters ? String(state.counters.packets_received) : '—',
        },
        {
          key: 'pktsTx',
          label: t('networks.packetsSent'),
          value: state.counters ? String(state.counters.packets_sent) : '—',
        },
      ]
    : [];

  return (
    <div className="detail-stack">
      <div className="overview-columns">
        <Card className="apple-card" title={t('networks.basicInfo')}>
          <KeyValueGrid
            items={[
              { key: 'name', label: t('networks.name'), value: network.name },
              { key: 'type', label: t('networks.type'), value: network.type },
              { key: 'status', label: t('networks.status'), value: network.status ?? '—' },
              {
                key: 'managed',
                label: t('networks.managed'),
                value: network.managed ? t('networks.managed') : t('networks.unmanaged'),
              },
              { key: 'project', label: t('common.project'), value: network.project ?? project },
              {
                key: 'usedBy',
                label: t('networks.usedBy'),
                value: network.used_by?.length ?? 0,
              },
            ]}
          />
        </Card>
        <Card className="apple-card" title={t('networks.config')}>
          <ConfigKeyValues config={network.config} emptyText={t('networks.noConfig')} />
        </Card>
      </div>
      <Card className="apple-card" title={t('networks.stateTitle')}>
        <QueryBoundary
          isLoading={stateQuery.isLoading}
          isError={stateQuery.isError}
          error={stateQuery.error}
          onRetry={() => void stateQuery.refetch()}
        >
          <KeyValueGrid items={stateItems} emptyText={t('networks.stateEmpty')} />
        </QueryBoundary>
      </Card>
    </div>
  );
}
