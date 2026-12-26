import { Menu, type MenuProps } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { PROJECT_SECTION_DEFS, type ProjectSectionId } from './options';

interface ProjectSectionMenuProps {
  active: ProjectSectionId;
  onChange: (section: ProjectSectionId) => void;
}

export function ProjectSectionMenu({ active, onChange }: ProjectSectionMenuProps) {
  const { t } = useTranslation();

  const items: MenuProps['items'] = useMemo(
    () => [
      { key: 'main', label: t('profileForm.menu.main') },
      { key: 'limits', label: t('projectForm.menu.limits') },
      {
        key: 'restrictions',
        label: t('projectForm.menu.restrictions'),
        children: PROJECT_SECTION_DEFS.filter((def) => def.restricted).map((def) => ({
          key: def.id,
          label: t(def.titleKey),
        })),
      },
    ],
    [t],
  );

  return (
    <Menu
      mode="inline"
      selectedKeys={[active]}
      defaultOpenKeys={['restrictions']}
      items={items}
      onClick={({ key }) => {
        if (key === 'restrictions') return;
        onChange(key as ProjectSectionId);
      }}
    />
  );
}
