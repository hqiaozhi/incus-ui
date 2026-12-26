import { DeleteOutlined, EditOutlined } from '@ant-design/icons';
import { App, Button, Card, Popconfirm, Tag } from 'antd';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { DevicesTable } from '@/components/ui/DevicesTable';
import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import { ProfileConfigSections } from '@/features/profiles/ProfileConfigSections';
import { useDeleteProfile, useProfile } from '@/features/profiles/queries';
import { describeError } from '@/lib/errors';

export function ProfileDetailPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { name = '' } = useParams();
  const { project } = useProjectContext();
  const profileQuery = useProfile(project, name);
  const deleteMutation = useDeleteProfile(project);
  const profile = profileQuery.data;

  const handleDelete = () => {
    deleteMutation.mutate(name, {
      onSuccess: () => {
        message.success(t('profiles.deleteSuccess'));
        navigate('/profiles');
      },
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  return (
    <>
      <PageHeader
        backTo="/profiles"
        backLabel={t('profiles.detailBack')}
        title={profile?.name ?? name}
        subtitle={profile?.description || t('profiles.detailTitle')}
        extra={
          profile ? (
            <div className="inline-actions">
              <Button
                type="primary"
                icon={<EditOutlined />}
                onClick={() => navigate(`/profiles/${encodeURIComponent(name)}/edit`)}
              >
                {t('common.edit')}
              </Button>
              {name !== 'default' ? (
                <Popconfirm
                  title={t('profiles.deleteConfirmTitle')}
                  description={t('profiles.deleteConfirmDesc', { name })}
                  okText={t('common.delete')}
                  cancelText={t('common.cancel')}
                  okButtonProps={{ danger: true, loading: deleteMutation.isPending }}
                  onConfirm={handleDelete}
                >
                  <Button danger icon={<DeleteOutlined />}>
                    {t('profiles.delete')}
                  </Button>
                </Popconfirm>
              ) : null}
            </div>
          ) : null
        }
      />
      <QueryBoundary
        isLoading={profileQuery.isLoading}
        isError={profileQuery.isError}
        error={profileQuery.error}
        onRetry={() => void profileQuery.refetch()}
      >
        {profile ? (
          <div className="detail-stack">
            <Card className="apple-card" title={t('profiles.config')}>
              <ProfileConfigSections config={profile.config} emptyText={t('profiles.noConfig')} />
            </Card>
            <Card className="apple-card" title={t('profiles.devices')}>
              <DevicesTable devices={profile.devices} emptyText={t('profiles.noDevices')} />
            </Card>
            <Card className="apple-card" title={t('profiles.usedByTitle')}>
              {profile.used_by?.length ? (
                <div className="used-by-list">
                  {profile.used_by.map((item) => (
                    <Tag key={item} variant="filled">
                      <Link
                        to={
                          item.startsWith('/1.0/instances/')
                            ? `/instances/${encodeURIComponent(item.split('/').pop() ?? '')}`
                            : '#'
                        }
                      >
                        {item}
                      </Link>
                    </Tag>
                  ))}
                </div>
              ) : (
                <span style={{ color: 'var(--text-secondary)' }}>{t('profiles.noUsedBy')}</span>
              )}
            </Card>
          </div>
        ) : null}
      </QueryBoundary>
    </>
  );
}
