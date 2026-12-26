import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { App, Button, Card, Popconfirm, Table, Tag, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { useAuth } from '@/features/auth/authContext';
import { UserFormModal } from '@/features/users/components/UserFormModal';
import { useDeleteUser, useUsers } from '@/features/users/queries';
import { describeError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import type { AppUser, UserRole } from '@/shared/types/app';

export function UsersPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { user: currentUser } = useAuth();
  const usersQuery = useUsers();
  const deleteMutation = useDeleteUser();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AppUser | null>(null);

  const openCreate = () => {
    setEditing(null);
    setOpen(true);
  };

  const openEdit = (record: AppUser) => {
    setEditing(record);
    setOpen(true);
  };

  const closeModal = () => {
    setEditing(null);
    setOpen(false);
  };

  const handleDelete = (id: number) => {
    deleteMutation.mutate(id, {
      onSuccess: () => message.success(t('users.deleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const columns: TableProps<AppUser>['columns'] = [
    {
      title: t('users.username'),
      dataIndex: 'username',
      render: (username: string) => (
        <span className="user-cell">
          <UserAvatar name={username} size={26} />
          <span>{username}</span>
        </span>
      ),
    },
    {
      title: t('users.displayName'),
      dataIndex: 'display_name',
      render: (value: string) => value || '—',
    },
    {
      title: t('users.role'),
      dataIndex: 'role',
      width: 110,
      render: (role: UserRole) => (
        <Tag variant="filled" color={role === 'admin' ? 'purple' : 'default'}>
          {role === 'admin' ? t('users.roleAdmin') : t('users.roleUser')}
        </Tag>
      ),
    },
    {
      title: t('users.active'),
      dataIndex: 'active',
      width: 100,
      render: (active: boolean) => (
        <Tag variant="filled" color={active ? 'green' : 'default'}>
          {active ? t('users.enabled') : t('users.disabled')}
        </Tag>
      ),
    },
    {
      title: t('users.lastLogin'),
      dataIndex: 'last_login_at',
      width: 150,
      render: (value: string | null) => formatDate(value),
    },
    {
      title: t('users.createdAt'),
      dataIndex: 'created_at',
      width: 150,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('users.actions'),
      key: 'actions',
      width: 150,
      render: (_, record) => {
        const isSelf = record.id === currentUser?.id;
        return (
          <div className="inline-actions">
            <Button size="small" type="link" onClick={() => openEdit(record)}>
              {t('common.edit')}
            </Button>
            <Popconfirm
              title={t('users.deleteConfirmTitle')}
              description={t('users.deleteConfirmDesc', { username: record.username })}
              okText={t('common.delete')}
              cancelText={t('common.cancel')}
              okButtonProps={{ danger: true }}
              disabled={isSelf}
              onConfirm={() => handleDelete(record.id)}
            >
              <Button size="small" danger type="link" disabled={isSelf}>
                {t('users.delete')}
              </Button>
            </Popconfirm>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader
        title={t('users.title')}
        subtitle={t('users.subtitle')}
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => void usersQuery.refetch()}>
              {t('common.refresh')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              {t('users.create')}
            </Button>
          </>
        }
      />
      <Card className="apple-card table-card">
        <QueryBoundary
          isLoading={usersQuery.isLoading}
          isError={usersQuery.isError}
          error={usersQuery.error}
          onRetry={() => void usersQuery.refetch()}
        >
          <Table<AppUser>
            rowKey="id"
            dataSource={usersQuery.data ?? []}
            columns={columns}
            pagination={false}
            locale={{ emptyText: t('users.empty') }}
          />
        </QueryBoundary>
      </Card>
      <UserFormModal open={open} editing={editing} onClose={closeModal} />
    </>
  );
}
