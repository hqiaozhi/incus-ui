import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { App, Button, Card, Popconfirm, Table, Tag, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { AclDetails } from '@/features/networks/components/AclDetails';
import { CreateNetworkAclModal } from '@/features/networks/components/CreateNetworkAclModal';
import { EditNetworkAclModal } from '@/features/networks/components/EditNetworkAclModal';
import { useDeleteNetworkAcl, useNetworkAcls } from '@/features/networks/queries';
import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import type { LxdNetworkAcl } from '@/shared/types/network';

export function NetworkAclsPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const aclsQuery = useNetworkAcls(project);
  const deleteMutation = useDeleteNetworkAcl(project);
  const [open, setOpen] = useState(false);
  const [editingAcl, setEditingAcl] = useState<LxdNetworkAcl | null>(null);

  const handleDelete = (name: string) => {
    deleteMutation.mutate(name, {
      onSuccess: () => message.success(t('networks.aclDeleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const columns: TableProps<LxdNetworkAcl>['columns'] = [
    { title: t('networks.aclName'), dataIndex: 'name' },
    {
      title: t('networks.aclDescription'),
      dataIndex: 'description',
      render: (value?: string) => value || '—',
    },
    {
      title: t('networks.aclIngress'),
      key: 'ingress',
      width: 110,
      render: (_, record) => <Tag variant="filled">{record.ingress?.length ?? 0}</Tag>,
    },
    {
      title: t('networks.aclEgress'),
      key: 'egress',
      width: 110,
      render: (_, record) => <Tag variant="filled">{record.egress?.length ?? 0}</Tag>,
    },
    {
      title: t('networks.usedBy'),
      key: 'usedBy',
      width: 90,
      render: (_, record) => record.used_by?.length ?? 0,
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 140,
      render: (_, record) => (
        <div className="inline-actions">
          <Button size="small" type="link" onClick={() => setEditingAcl(record)}>
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={t('networks.aclDeleteConfirmTitle')}
            description={t('networks.aclDeleteConfirmDesc', { name: record.name })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record.name)}
          >
            <Button size="small" danger type="link">
              {t('networks.aclDelete')}
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('networks.aclTitle')}
        subtitle={t('networks.aclSubtitle')}
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => void aclsQuery.refetch()}>
              {t('common.refresh')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
              {t('networks.aclCreate')}
            </Button>
          </>
        }
      />
      <Card className="apple-card table-card">
        <QueryBoundary
          isLoading={aclsQuery.isLoading}
          isError={aclsQuery.isError}
          error={aclsQuery.error}
          onRetry={() => void aclsQuery.refetch()}
        >
          <Table<LxdNetworkAcl>
            rowKey="name"
            dataSource={aclsQuery.data ?? []}
            columns={columns}
            pagination={false}
            locale={{ emptyText: t('common.noData') }}
            expandable={{
              expandedRowRender: (record) => <AclDetails acl={record} />,
            }}
          />
        </QueryBoundary>
      </Card>
      <CreateNetworkAclModal open={open} onClose={() => setOpen(false)} />
      {editingAcl ? (
        <EditNetworkAclModal acl={editingAcl} onClose={() => setEditingAcl(null)} />
      ) : null}
    </>
  );
}
