import { EditOutlined } from '@ant-design/icons';
import { App, Button, Card, Tabs } from 'antd';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import { ConfigMapModal } from '@/components/ui/ConfigMapModal';
import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { ForwardsPanel } from '@/features/networks/components/ForwardsPanel';
import { LeasesPanel } from '@/features/networks/components/LeasesPanel';
import { NetworkOverview } from '@/features/networks/components/NetworkOverview';
import { useNetwork, useUpdateNetwork } from '@/features/networks/queries';
import { describeError } from '@/lib/errors';
import { useProjectContext } from '@/features/projects/projectContext';

export function NetworkDetailPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { name = '' } = useParams();
  const { project } = useProjectContext();
  const networkQuery = useNetwork(project, name);
  const updateMutation = useUpdateNetwork(project);
  const network = networkQuery.data;
  const [editOpen, setEditOpen] = useState(false);

  const handleEdit = async (values: { description?: string; config: Record<string, string> }) => {
    try {
      await updateMutation.mutateAsync({
        name,
        input: { description: values.description, config: values.config },
      });
      message.success(t('networks.updateSuccess'));
      setEditOpen(false);
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
      throw error;
    }
  };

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
        extra={
          network?.managed ? (
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => setEditOpen(true)}
            >
              {t('common.edit')}
            </Button>
          ) : null
        }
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
      {network ? (
        <ConfigMapModal
          open={editOpen}
          title={t('networks.editTitle')}
          description={network.description ?? ''}
          showDescription
          config={network.config}
          saving={updateMutation.isPending}
          onCancel={() => setEditOpen(false)}
          onSubmit={handleEdit}
        />
      ) : null}
    </>
  );
}
