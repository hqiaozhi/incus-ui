import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { App, Button, Form, Input, Modal, Popconfirm, Switch, Table, type TableProps } from 'antd';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { describeError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import type { LxdInstanceBackup } from '@/shared/types/instance';

import { buildBackupExportUrl } from '../api';
import { useBackups, useCreateBackup, useDeleteBackup, useRenameBackup } from '../queries';

interface BackupsPanelProps {
  project: string;
  instanceName: string;
}

interface BackupFormValues {
  name: string;
  instanceOnly: boolean;
  optimizedStorage: boolean;
}

export function BackupsPanel({ project, instanceName }: BackupsPanelProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<BackupFormValues>();
  const [renameForm] = Form.useForm<{ name: string }>();
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const backupsQuery = useBackups(project, instanceName);
  const createMutation = useCreateBackup(project, instanceName);
  const deleteMutation = useDeleteBackup(project, instanceName);
  const renameMutation = useRenameBackup(project, instanceName);

  useEffect(() => {
    if (!renaming) {
      return;
    }
    renameForm.resetFields();
    renameForm.setFieldsValue({ name: renaming });
  }, [renaming, renameForm]);

  const handleCreate = async () => {
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        name: values.name.trim(),
        instanceOnly: values.instanceOnly,
        optimizedStorage: values.optimizedStorage,
      });
      message.success(t('instances.backupsCreated'));
      form.resetFields();
      setOpen(false);
    } catch (error) {
      message.error(describeError(error, t, 'instances.actionFailed'));
    }
  };

  const handleDelete = (name: string) => {
    deleteMutation.mutate(name, {
      onSuccess: () => message.success(t('instances.backupsDeleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'instances.actionFailed')),
    });
  };

  const openRename = (name: string) => {
    setRenaming(name);
  };

  const handleRename = async () => {
    if (!renaming) {
      return;
    }
    const values = await renameForm.validateFields();
    try {
      await renameMutation.mutateAsync({ backupName: renaming, newName: values.name.trim() });
      message.success(t('instances.backupsRenameSuccess'));
      setRenaming(null);
      renameForm.resetFields();
    } catch (error) {
      message.error(describeError(error, t, 'instances.actionFailed'));
    }
  };

  const columns: TableProps<LxdInstanceBackup>['columns'] = [
    { title: t('instances.backupsName'), dataIndex: 'name' },
    {
      title: t('common.created'),
      dataIndex: 'created_at',
      width: 160,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('instances.backupsExpires'),
      dataIndex: 'expires_at',
      width: 160,
      render: (value?: string) => (value?.startsWith('0001') ? '—' : formatDate(value)),
    },
    {
      title: t('instances.backupsInstanceOnlyLabel'),
      dataIndex: 'instance_only',
      width: 100,
      render: (value: boolean) => (value ? t('common.yes') : t('common.no')),
    },
    {
      title: t('instances.backupsOptimizedStorageLabel'),
      dataIndex: 'optimized_storage',
      width: 110,
      render: (value: boolean) => (value ? t('common.yes') : t('common.no')),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 210,
      render: (_, record) => (
        <div className="inline-actions">
          <Button
            size="small"
            type="link"
            href={buildBackupExportUrl(project, instanceName, record.name)}
            target="_blank"
            rel="noreferrer"
          >
            {t('instances.backupsExport')}
          </Button>
          <Button size="small" type="link" onClick={() => openRename(record.name)}>
            {t('instances.backupsRename')}
          </Button>
          <Popconfirm
            title={t('instances.backupsDeleteConfirmTitle')}
            description={t('instances.backupsDeleteConfirmDesc', { name: record.name })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record.name)}
          >
            <Button size="small" danger type="link">
              {t('common.delete')}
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
        <Button icon={<ReloadOutlined />} onClick={() => void backupsQuery.refetch()}>
          {t('common.refresh')}
        </Button>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
          {t('instances.backupsCreate')}
        </Button>
      </div>
      <QueryBoundary
        isLoading={backupsQuery.isLoading}
        isError={backupsQuery.isError}
        error={backupsQuery.error}
        onRetry={() => void backupsQuery.refetch()}
      >
        <Table<LxdInstanceBackup>
          rowKey="name"
          size="middle"
          pagination={false}
          dataSource={backupsQuery.data ?? []}
          columns={columns}
          locale={{ emptyText: t('instances.backupsEmpty') }}
        />
      </QueryBoundary>
      <Modal
        open={open}
        title={t('instances.backupsCreateTitle')}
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
        <Form<BackupFormValues>
          form={form}
          layout="vertical"
          requiredMark={false}
          initialValues={{ instanceOnly: true, optimizedStorage: false }}
        >
          <Form.Item
            name="name"
            label={t('instances.backupsName')}
            rules={[
              { required: true, message: t('instances.backupsNameRequired') },
              { pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, message: t('instances.nameInvalid') },
            ]}
          >
            <Input placeholder={t('instances.backupsNamePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="instanceOnly"
            label={t('instances.backupsInstanceOnly')}
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
          <Form.Item
            name="optimizedStorage"
            label={t('instances.backupsOptimizedStorage')}
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={Boolean(renaming)}
        title={t('instances.backupsRenameTitle')}
        okText={t('common.save')}
        cancelText={t('common.cancel')}
        confirmLoading={renameMutation.isPending}
        onOk={() => void handleRename()}
        onCancel={() => {
          setRenaming(null);
          renameForm.resetFields();
        }}
        destroyOnHidden
      >
        <Form<{ name: string }>
          form={renameForm}
          layout="vertical"
          requiredMark={false}
          className="modal-form"
        >
          <Form.Item
            name="name"
            label={t('instances.backupsNewName')}
            rules={[
              { required: true, message: t('instances.backupsNameRequired') },
              { pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, message: t('instances.nameInvalid') },
            ]}
            style={{ marginBottom: 0 }}
          >
            <Input placeholder={t('instances.backupsNewNamePlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
