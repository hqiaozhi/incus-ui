import { Tabs } from 'antd';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { IsoVolumesPanel } from '@/features/images/components/IsoVolumesPanel';
import { LocalImagesPanel } from '@/features/images/components/LocalImagesPanel';
import { RemoteImagesPanel } from '@/features/images/components/RemoteImagesPanel';

export function ImagesPage() {
  const { t } = useTranslation();

  return (
    <>
      <PageHeader title={t('images.title')} subtitle={t('images.subtitle')} />
      <div className="apple-card table-card image-tabs-card">
        <Tabs
          defaultActiveKey="local"
          items={[
            { key: 'local', label: t('images.tabLocal'), children: <LocalImagesPanel /> },
            { key: 'remote', label: t('images.tabRemote'), children: <RemoteImagesPanel /> },
            { key: 'iso', label: t('images.tabIso'), children: <IsoVolumesPanel /> },
          ]}
        />
      </div>
    </>
  );
}
