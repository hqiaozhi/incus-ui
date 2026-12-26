import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { InstanceFormEditor } from '@/features/instances/form/InstanceFormEditor';
import { useInstance } from '@/features/instances/queries';
import { useProjectContext } from '@/features/projects/projectContext';

export function InstanceFormPage() {
  const { t } = useTranslation();
  const { name } = useParams();
  const { project } = useProjectContext();
  const isEdit = Boolean(name);
  const instanceQuery = useInstance(project, isEdit ? name : undefined);
  const instance = instanceQuery.data;

  if (!isEdit) {
    return (
      <>
        <PageHeader
          title={t('instanceForm.createTitle')}
          subtitle={t('instanceForm.createSubtitle')}
          backTo="/instances"
          backLabel={t('instanceForm.backToList')}
        />
        <InstanceFormEditor mode="create" project={project} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={t('instanceForm.editTitle', { name: name ?? '' })}
        subtitle={t('instanceForm.editSubtitle')}
        backTo={`/instances/${encodeURIComponent(name ?? '')}`}
        backLabel={t('instanceForm.backToDetail')}
      />
      <QueryBoundary
        isLoading={instanceQuery.isLoading}
        isError={instanceQuery.isError}
        error={instanceQuery.error}
        onRetry={() => void instanceQuery.refetch()}
      >
        {instance ? (
          <InstanceFormEditor
            key={instance.name}
            mode="edit"
            project={project}
            instance={instance}
          />
        ) : null}
      </QueryBoundary>
    </>
  );
}
