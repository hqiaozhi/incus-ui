import { Spin } from 'antd';
import { useTranslation } from 'react-i18next';

export function FullPageLoader() {
  const { t } = useTranslation();
  return (
    <div className="full-page-loader">
      <Spin size="large" />
      <span>{t('common.loading')}</span>
    </div>
  );
}
