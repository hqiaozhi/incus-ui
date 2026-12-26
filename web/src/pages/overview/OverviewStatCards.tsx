import {
  CloudServerOutlined,
  DatabaseOutlined,
  FolderOutlined,
  GlobalOutlined,
  PictureOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

import { StatCard } from '@/components/ui/StatCard';
import { useImages } from '@/features/images/queries';
import { useInstances } from '@/features/instances/queries';
import { useNetworks } from '@/features/networks/queries';
import { useProjectContext } from '@/features/projects/projectContext';
import { useProjects } from '@/features/projects/queries';
import { useStoragePools } from '@/features/storage/queries';
import { useWarnings } from '@/features/warnings/queries';

export function OverviewStatCards() {
  const { t } = useTranslation();
  const { project } = useProjectContext();
  const instances = useInstances(project).data ?? [];
  const projectsCount = useProjects().data?.length ?? 0;
  const networksCount = useNetworks(project).data?.length ?? 0;
  const poolsCount = useStoragePools(project).data?.length ?? 0;
  const imagesCount = useImages(project).data?.length ?? 0;
  const warningsCount = (useWarnings(project).data ?? []).filter(
    (warning) => warning.status === 'new',
  ).length;
  const running = instances.filter((item) => item.status === 'Running').length;
  const stopped = instances.filter((item) => item.status === 'Stopped').length;

  return (
    <div className="stat-grid">
      <StatCard
        icon={<CloudServerOutlined />}
        label={t('overview.instances')}
        value={instances.length}
        hint={`${t('overview.running')} ${running} · ${t('overview.stopped')} ${stopped}`}
        tone="blue"
        to="/instances"
      />
      <StatCard
        icon={<FolderOutlined />}
        label={t('overview.projects')}
        value={projectsCount}
        tone="purple"
        to="/projects"
      />
      <StatCard
        icon={<GlobalOutlined />}
        label={t('overview.networks')}
        value={networksCount}
        tone="green"
        to="/networks"
      />
      <StatCard
        icon={<DatabaseOutlined />}
        label={t('overview.storagePools')}
        value={poolsCount}
        tone="purple"
        to="/storage/pools"
      />
      <StatCard
        icon={<PictureOutlined />}
        label={t('overview.images')}
        value={imagesCount}
        tone="orange"
        to="/images"
      />
      <StatCard
        icon={<WarningOutlined />}
        label={t('overview.activeWarnings')}
        value={warningsCount}
        tone={warningsCount > 0 ? 'red' : 'green'}
        to="/warnings"
      />
    </div>
  );
}
