import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import { ProfileFormEditor } from '@/features/profiles/form/ProfileFormEditor';
import { useProfile } from '@/features/profiles/queries';

export function ProfileFormPage() {
  const { t } = useTranslation();
  const { name } = useParams();
  const { project } = useProjectContext();
  const isEdit = Boolean(name);
  const profileQuery = useProfile(project, isEdit ? name : undefined);
  const profile = profileQuery.data;

  if (!isEdit) {
    return (
      <>
        <PageHeader
          title={t('profileForm.createTitle')}
          subtitle={t('profileForm.createSubtitle')}
          backTo="/profiles"
          backLabel={t('profileForm.backToList')}
        />
        <ProfileFormEditor mode="create" project={project} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={t('profileForm.editTitle', { name: name ?? '' })}
        subtitle={t('profileForm.editSubtitle')}
        backTo={`/profiles/${encodeURIComponent(name ?? '')}`}
        backLabel={t('profileForm.backToDetail')}
      />
      <QueryBoundary
        isLoading={profileQuery.isLoading}
        isError={profileQuery.isError}
        error={profileQuery.error}
        onRetry={() => void profileQuery.refetch()}
      >
        {profile ? (
          <ProfileFormEditor key={profile.name} mode="edit" project={project} profile={profile} />
        ) : null}
      </QueryBoundary>
    </>
  );
}
