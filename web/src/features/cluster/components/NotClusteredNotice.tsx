import { Alert } from 'antd';
import { useTranslation } from 'react-i18next';

export function NotClusteredNotice() {
  const { t } = useTranslation();
  return (
    <Alert
      type="info"
      showIcon
      title={t('cluster.notClusteredTitle')}
      description={t('cluster.notClusteredDesc')}
    />
  );
}
