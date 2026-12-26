import { EditOutlined, ReloadOutlined } from '@ant-design/icons';
import { App, Button, Card, Popconfirm, Space, Table, Tag, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { KeyValueGrid } from '@/components/ui/KeyValueGrid';
import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { EditMemberModal } from '@/features/cluster/components/EditMemberModal';
import { NotClusteredNotice } from '@/features/cluster/components/NotClusteredNotice';
import { useClusterMembers, useUpdateClusterMemberState } from '@/features/cluster/queries';
import { useProjectContext } from '@/features/projects/projectContext';
import { useServerInfo } from '@/features/server/queries';
import { describeError } from '@/lib/errors';
import type { LxdClusterMember } from '@/shared/types/cluster';

const STATUS_COLOR: Record<string, string> = {
  Online: 'green',
  Offline: 'default',
  Evacuated: 'orange',
  Evacuating: 'orange',
  Restoring: 'orange',
  Blocked: 'red',
};

export function ClusterMembersPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const serverQuery = useServerInfo();
  const clustered = serverQuery.data?.environment?.server_clustered ?? false;
  const membersQuery = useClusterMembers(clustered);
  const memberStateMutation = useUpdateClusterMemberState();
  const [editingMember, setEditingMember] = useState<LxdClusterMember | null>(null);
  const environment = serverQuery.data?.environment;

  const handleMemberAction = (name: string, action: 'evacuate' | 'restore') => {
    memberStateMutation.mutate(
      { name, action },
      {
        onSuccess: () =>
          message.success(
            t(
              action === 'evacuate'
                ? 'cluster.memberEvacuateSuccess'
                : 'cluster.memberRestoreSuccess',
            ),
          ),
        onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
      },
    );
  };

  const columns: TableProps<LxdClusterMember>['columns'] = [
    { title: t('cluster.memberName'), dataIndex: 'server_name' },
    {
      title: t('cluster.memberStatus'),
      dataIndex: 'status',
      width: 130,
      render: (status: string) => (
        <Tag variant="filled" color={STATUS_COLOR[status] ?? 'default'}>
          {status}
        </Tag>
      ),
    },
    {
      title: t('cluster.memberRoles'),
      dataIndex: 'roles',
      render: (roles: string[]) => (
        <div className="inline-actions">
          {(roles ?? []).map((role) => (
            <Tag key={role} variant="filled">
              {role}
            </Tag>
          ))}
        </div>
      ),
    },
    {
      title: t('cluster.memberGroups'),
      dataIndex: 'groups',
      render: (groups?: string[]) => (groups?.length ? groups.join(', ') : '—'),
    },
    { title: t('cluster.memberArchitecture'), dataIndex: 'architecture', width: 120 },
    {
      title: t('cluster.memberDatabase'),
      dataIndex: 'database',
      width: 110,
      render: (value?: boolean) => (value ? t('common.yes') : t('common.no')),
    },
    { title: t('cluster.memberUrl'), dataIndex: 'url' },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 220,
      render: (_, record) => (
        <Space size={4}>
          <Button
            size="small"
            type="link"
            icon={<EditOutlined />}
            onClick={() => setEditingMember(record)}
          >
            {t('common.edit')}
          </Button>
          {record.status === 'Evacuated' ? (
            <Popconfirm
              title={t('cluster.memberRestoreConfirmTitle')}
              description={t('cluster.memberRestoreConfirmDesc', { name: record.server_name })}
              okText={t('cluster.memberRestore')}
              cancelText={t('common.cancel')}
              onConfirm={() => handleMemberAction(record.server_name, 'restore')}
            >
              <Button size="small" type="link">
                {t('cluster.memberRestore')}
              </Button>
            </Popconfirm>
          ) : (
            <Popconfirm
              title={t('cluster.memberEvacuateConfirmTitle')}
              description={t('cluster.memberEvacuateConfirmDesc', { name: record.server_name })}
              okText={t('cluster.memberEvacuate')}
              cancelText={t('common.cancel')}
              okButtonProps={{ danger: true }}
              onConfirm={() => handleMemberAction(record.server_name, 'evacuate')}
            >
              <Button size="small" type="link" danger>
                {t('cluster.memberEvacuate')}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('cluster.membersTitle')}
        subtitle={t('cluster.membersSubtitle')}
        extra={
          <Button
            icon={<ReloadOutlined />}
            onClick={() => void (clustered ? membersQuery.refetch() : serverQuery.refetch())}
          >
            {t('common.refresh')}
          </Button>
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
              isLoading={membersQuery.isLoading}
              isError={membersQuery.isError}
              error={membersQuery.error}
              onRetry={() => void membersQuery.refetch()}
            >
              <Table<LxdClusterMember>
                rowKey="server_name"
                dataSource={membersQuery.data ?? []}
                columns={columns}
                pagination={false}
                locale={{ emptyText: t('cluster.memberEmpty') }}
              />
            </QueryBoundary>
          </Card>
        ) : (
          <div className="detail-stack">
            <NotClusteredNotice />
            <Card className="apple-card" title={t('settings.server')}>
              <KeyValueGrid
                items={[
                  {
                    key: 'name',
                    label: t('settings.serverName'),
                    value: environment?.server_name || '—',
                  },
                  {
                    key: 'version',
                    label: t('settings.serverVersion'),
                    value: environment?.server_version ?? '—',
                  },
                  {
                    key: 'os',
                    label: t('settings.os'),
                    value: environment?.os_name ?? '—',
                  },
                  {
                    key: 'arch',
                    label: t('settings.architectures'),
                    value: environment?.architectures?.join(', ') ?? '—',
                  },
                  {
                    key: 'cluster',
                    label: t('settings.cluster'),
                    value: environment?.server_clustered
                      ? t('settings.clustered')
                      : t('settings.standalone'),
                  },
                  {
                    key: 'project',
                    label: t('common.currentProject'),
                    value: project,
                  },
                ]}
              />
            </Card>
          </div>
        )}
      </QueryBoundary>
      <EditMemberModal
        open={Boolean(editingMember)}
        member={editingMember}
        onClose={() => setEditingMember(null)}
      />
    </>
  );
}
