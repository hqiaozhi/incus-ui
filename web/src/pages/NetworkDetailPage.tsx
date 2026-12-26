import { Card, Tabs } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { ForwardsPanel } from '@/features/networks/components/ForwardsPanel';
import { LeasesPanel } from '@/features/networks/components/LeasesPanel';
import { NetworkOverview } from '@/features/networks/components/NetworkOverview';
import { useNetwork } from '@/features/networks/queries';
import { useProjectContext } from '@/features/projects/projectContext';

export function NetworkDetailPage() {
  const { t } = useTranslation();
  const { name = '' } = useParams();
  const { project } = useProjectContext();
  const networkQuery = useNetwork(project, name);
  const network = networkQuery.data;

  const tabs = useMemo(
    () => [
      {
        key: 'overview',
        label: t('networks.overviewTab'),
        children: network ? <NetworkOverview network={network} project={project} /> : null,
      },
      {
        key: 'forwards',
        label: t('networks.forwardsTab'),
        children: <ForwardsPanel network={name} />,
      },
      {
        key: 'leases',
        label: t('networks.leasesTab'),
        children: <LeasesPanel network={name} />,
      },
    ],
    [network, name, project, t],
  );

  return (
    <>
      <PageHeader
        backTo="/networks"
        backLabel={t('networks.backToList')}
        title={network?.name ?? name}
        subtitle={network ? `${network.type} · ${network.project ?? project}` : undefined}
      />
      <QueryBoundary
        isLoading={networkQuery.isLoading}
        isError={networkQuery.isError}
        error={networkQuery.error}
        onRetry={() => void networkQuery.refetch()}
      >
        <Card className="apple-card">
          <Tabs items={tabs} destroyOnHidden={false} />
        </Card>
      </QueryBoundary>
    </>
  );
}
