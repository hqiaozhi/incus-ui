import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { ProjectFormEditor } from '@/features/projects/form/ProjectFormEditor';
import { useProject } from '@/features/projects/queries';

export function ProjectFormPage() {
  const { t } = useTranslation();
  const { name } = useParams();
  const isEdit = Boolean(name);
  const projectQuery = useProject(isEdit ? name : undefined);
  const project = projectQuery.data;

  if (!isEdit) {
    return (
      <>
        <PageHeader
          title={t('projectForm.createTitle')}
          subtitle={t('projectForm.createSubtitle')}
          backTo="/projects"
          backLabel={t('projectForm.backToList')}
        />
        <ProjectFormEditor mode="create" />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={t('projectForm.editTitle', { name: name ?? '' })}
        subtitle={t('projectForm.editSubtitle')}
        backTo={`/projects/${encodeURIComponent(name ?? '')}`}
        backLabel={t('projectForm.backToDetail')}
      />
      <QueryBoundary
        isLoading={projectQuery.isLoading}
        isError={projectQuery.isError}
        error={projectQuery.error}
        onRetry={() => void projectQuery.refetch()}
      >
        {project ? <ProjectFormEditor key={project.name} mode="edit" project={project} /> : null}
      </QueryBoundary>
    </>
  );
}
