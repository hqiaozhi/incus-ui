import { Select, Tooltip } from 'antd';
import { useTranslation } from 'react-i18next';

import { useProjectContext } from '@/features/projects/projectContext';

export function ProjectSelector() {
  const { t } = useTranslation();
  const { project, setProject, projects, isLoading } = useProjectContext();
  const options = projects.map((item) => ({ value: item.name, label: item.name }));

  if (!isLoading && options.length === 0) {
    return null;
  }

  return (
    <Tooltip title={t('common.currentProject')}>
      <Select
        aria-label={t('common.currentProject')}
        value={project}
        options={options}
        loading={isLoading}
        onChange={setProject}
        popupMatchSelectWidth={false}
        className="project-selector"
      />
    </Tooltip>
  );
}
