import { EditOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { App, Button, Card, Popconfirm, Space, Table, Tag, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { CreateGroupModal } from '@/features/cluster/components/CreateGroupModal';
import { EditGroupModal } from '@/features/cluster/components/EditGroupModal';
import { NotClusteredNotice } from '@/features/cluster/components/NotClusteredNotice';
import {
  useClusterGroups,
  useClusterMembers,
  useDeleteClusterGroup,
} from '@/features/cluster/queries';
import { useServerInfo } from '@/features/server/queries';
import { describeError } from '@/lib/errors';
import type { LxdClusterGroup } from '@/shared/types/cluster';

export function ClusterGroupsPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const serverQuery = useServerInfo();
  const clustered = serverQuery.data?.environment?.server_clustered ?? false;
  const groupsQuery = useClusterGroups(clustered);
  const membersQuery = useClusterMembers(clustered);
  const deleteMutation = useDeleteClusterGroup();
  const [open, setOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<LxdClusterGroup | null>(null);

  const handleDelete = (name: string) => {
    deleteMutation.mutate(name, {
      onSuccess: () => message.success(t('cluster.groupDeleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const columns: TableProps<LxdClusterGroup>['columns'] = [
    { title: t('cluster.groupName'), dataIndex: 'name' },
    {
      title: t('common.description'),
      dataIndex: 'description',
      render: (value?: string) => value || '—',
    },
    {
      title: t('cluster.groupMembers'),
      dataIndex: 'members',
      render: (members?: string[]) =>
        members?.length ? (
          <div className="inline-actions">
            {members.map((member) => (
              <Tag key={member} variant="filled">
                {member}
              </Tag>
            ))}
          </div>
        ) : (
          '—'
        ),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 160,
      render: (_, record) => (
        <Space size={4}>
          <Button
            size="small"
            type="link"
            icon={<EditOutlined />}
            onClick={() => setEditingGroup(record)}
          >
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={t('cluster.groupDeleteConfirmTitle')}
            description={t('cluster.groupDeleteConfirmDesc', { name: record.name })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record.name)}
          >
            <Button size="small" danger type="link">
              {t('cluster.groupDelete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const memberNames = (membersQuery.data ?? []).map((member) => member.server_name);

  return (
    <>
      <PageHeader
        title={t('cluster.groupsTitle')}
        subtitle={t('cluster.groupsSubtitle')}
        extra={
          clustered ? (
            <>
              <Button icon={<ReloadOutlined />} onClick={() => void groupsQuery.refetch()}>
                {t('common.refresh')}
              </Button>
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
                {t('cluster.groupCreate')}
              </Button>
            </>
          ) : (
            <Button icon={<ReloadOutlined />} onClick={() => void serverQuery.refetch()}>
              {t('common.refresh')}
            </Button>
          )
        }
      />
      <QueryBoundary
        isLoading={serverQuery.isLoading}
        isError={serverQuery.isError}
        error={serverQuery.error}
        onRetry={() => void serverQuery.refetch()}
      >
        {clustered ? (
          <Card className="apple-card table-card">
            <QueryBoundary
              isLoading={groupsQuery.isLoading}
              isError={groupsQuery.isError}
              error={groupsQuery.error}
              onRetry={() => void groupsQuery.refetch()}
            >
              <Table<LxdClusterGroup>
                rowKey="name"
                dataSource={groupsQuery.data ?? []}
                columns={columns}
                pagination={false}
                locale={{ emptyText: t('cluster.groupEmpty') }}
              />
            </QueryBoundary>
          </Card>
        ) : (
          <NotClusteredNotice />
        )}
      </QueryBoundary>
      <CreateGroupModal open={open} memberNames={memberNames} onClose={() => setOpen(false)} />
      <EditGroupModal
        open={Boolean(editingGroup)}
        group={editingGroup}
        memberNames={memberNames}
        onClose={() => setEditingGroup(null)}
      />
    </>
  );
}
