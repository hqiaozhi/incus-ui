import { PlusOutlined } from '@ant-design/icons';
import { App, Button, Form, Input, Modal, Popconfirm, Switch, Table, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { describeError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import type { LxdInstanceSnapshot } from '@/shared/types/instance';

import { useCreateSnapshot, useDeleteSnapshot, useRestoreSnapshot, useSnapshots } from '../queries';
import { SnapshotRenameModal } from './SnapshotRenameModal';

interface SnapshotsPanelProps {
  project: string;
  instanceName: string;
}

interface SnapshotFormValues {
  name: string;
  stateful: boolean;
}

export function SnapshotsPanel({ project, instanceName }: SnapshotsPanelProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<SnapshotFormValues>();
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const snapshotsQuery = useSnapshots(project, instanceName);
  const createMutation = useCreateSnapshot(project, instanceName);
  const deleteMutation = useDeleteSnapshot(project, instanceName);
  const restoreMutation = useRestoreSnapshot(project, instanceName);

  const handleCreate = async () => {
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({ name: values.name.trim(), stateful: values.stateful });
      message.success(t('instances.snapshotCreated'));
      form.resetFields();
      setOpen(false);
    } catch (error) {
      message.error(describeError(error, t, 'instances.actionFailed'));
    }
  };

  const handleDelete = (name: string) => {
    deleteMutation.mutate(name, {
      onSuccess: () => message.success(t('instances.snapshotDeleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'instances.actionFailed')),
    });
  };

  const handleRestore = (name: string) => {
    restoreMutation.mutate(name, {
      onSuccess: () => message.success(t('instances.snapshotRestoreSuccess')),
      onError: (error) => message.error(describeError(error, t, 'instances.actionFailed')),
    });
  };

  const columns: TableProps<LxdInstanceSnapshot>['columns'] = [
    { title: t('instances.snapshotName'), dataIndex: 'name' },
    {
      title: t('common.created'),
      dataIndex: 'created_at',
      width: 160,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('instances.snapshotStateful'),
      dataIndex: 'stateful',
      width: 110,
      render: (value: boolean) => (value ? t('common.yes') : t('common.no')),
    },
    {
      title: t('instances.snapshotExpires'),
      dataIndex: 'expires_at',
      width: 160,
      render: (value: string) => (value?.startsWith('0001') ? '—' : formatDate(value)),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 210,
      render: (_, record) => (
        <div className="inline-actions">
          <Popconfirm
            title={t('instances.snapshotRestoreConfirmTitle')}
            description={t('instances.snapshotRestoreConfirmDesc', { name: record.name })}
            okText={t('instances.snapshotRestore')}
            cancelText={t('common.cancel')}
            onConfirm={() => handleRestore(record.name)}
          >
            <Button size="small" type="link">
              {t('instances.snapshotRestore')}
            </Button>
          </Popconfirm>
          <Button size="small" type="link" onClick={() => setRenaming(record.name)}>
            {t('instances.snapshotRename')}
          </Button>
          <Popconfirm
            title={t('instances.snapshotDeleteConfirmTitle')}
            description={t('instances.snapshotDeleteConfirmDesc', { name: record.name })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record.name)}
          >
            <Button size="small" danger type="link">
              {t('instances.snapshotDelete')}
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="filter-bar">
        <div className="filter-spacer" />
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
          {t('instances.snapshotCreate')}
        </Button>
      </div>
      <QueryBoundary
        isLoading={snapshotsQuery.isLoading}
        isError={snapshotsQuery.isError}
        error={snapshotsQuery.error}
        onRetry={() => void snapshotsQuery.refetch()}
      >
        <Table<LxdInstanceSnapshot>
          rowKey="name"
          size="middle"
          pagination={false}
          dataSource={snapshotsQuery.data ?? []}
          columns={columns}
          locale={{ emptyText: t('instances.snapshotEmpty') }}
        />
      </QueryBoundary>
      <Modal
        open={open}
        title={t('instances.snapshotCreateTitle')}
        okText={t('common.create')}
        cancelText={t('common.cancel')}
        confirmLoading={createMutation.isPending}
        onOk={() => void handleCreate()}
        onCancel={() => {
          form.resetFields();
          setOpen(false);
        }}
        destroyOnHidden
      >
        <Form<SnapshotFormValues>
          form={form}
          layout="vertical"
          requiredMark={false}
          className="modal-form"
          initialValues={{ stateful: false }}
        >
          <Form.Item
            name="name"
            label={t('instances.snapshotName')}
            rules={[
              { required: true, message: t('instances.snapshotNameRequired') },
              { pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, message: t('instances.nameInvalid') },
            ]}
          >
            <Input placeholder={t('instances.snapshotNamePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="stateful"
            label={t('instances.snapshotStateful')}
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
      <SnapshotRenameModal
        project={project}
        instanceName={instanceName}
        snapshotName={renaming}
        onClose={() => setRenaming(null)}
      />
    </>
  );
}
