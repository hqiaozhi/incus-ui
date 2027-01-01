import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { App, Button, Form, Input, Modal, Popconfirm, Table, type TableProps } from 'antd';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import type { LxdVolumeSnapshot } from '@/shared/types/storage';

import {
  useCreateVolumeSnapshot,
  useDeleteVolumeSnapshot,
  useRenameVolumeSnapshot,
  useRestoreVolumeSnapshot,
  useVolumeSnapshots,
} from '../queries';

interface VolumeSnapshotsModalProps {
  volume: { pool: string; name: string } | null;
  onClose: () => void;
}

interface SnapshotFormValues {
  name: string;
}

export function VolumeSnapshotsModal({ volume, onClose }: VolumeSnapshotsModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<SnapshotFormValues>();
  const [renameForm] = Form.useForm<SnapshotFormValues>();
  const [renaming, setRenaming] = useState<string | null>(null);
  const pool = volume?.pool ?? '';
  const volumeName = volume?.name ?? '';
  const snapshotsQuery = useVolumeSnapshots(project, pool, volumeName);
  const createMutation = useCreateVolumeSnapshot(project);
  const deleteMutation = useDeleteVolumeSnapshot(project);
  const restoreMutation = useRestoreVolumeSnapshot(project);
  const renameMutation = useRenameVolumeSnapshot(project);

  useEffect(() => {
    if (!renaming) {
      return;
    }
    renameForm.resetFields();
    renameForm.setFieldsValue({ name: renaming });
  }, [renaming, renameForm]);

  const handleCreate = async () => {
    if (!volume) {
      return;
    }
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        pool: volume.pool,
        volume: volume.name,
        name: values.name.trim(),
      });
      message.success(t('storage.volumeSnapshotCreateSuccess'));
      form.resetFields();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  const handleDelete = (snapshotName: string) => {
    if (!volume) {
      return;
    }
    deleteMutation.mutate(
      { pool: volume.pool, volume: volume.name, snapshotName },
      {
        onSuccess: () => message.success(t('storage.volumeSnapshotDeleteSuccess')),
        onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
      },
    );
  };

  const handleRestore = (snapshotName: string) => {
    if (!volume) {
      return;
    }
    restoreMutation.mutate(
      { pool: volume.pool, volume: volume.name, snapshotName },
      {
        onSuccess: () => message.success(t('storage.volumeSnapshotRestoreSuccess')),
        onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
      },
    );
  };

  const openRename = (snapshotName: string) => {
    setRenaming(snapshotName);
  };

  const handleRename = async () => {
    if (!volume || !renaming) {
      return;
    }
    const values = await renameForm.validateFields();
    try {
      await renameMutation.mutateAsync({
        pool: volume.pool,
        volume: volume.name,
        snapshotName: renaming,
        newName: values.name.trim(),
      });
      message.success(t('storage.volumeSnapshotRenameSuccess'));
      setRenaming(null);
      renameForm.resetFields();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  const columns: TableProps<LxdVolumeSnapshot>['columns'] = [
    { title: t('storage.volumeSnapshotName'), dataIndex: 'name' },
    {
      title: t('common.created'),
      dataIndex: 'created_at',
      width: 160,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('instances.snapshotExpires'),
      dataIndex: 'expires_at',
      width: 160,
      render: (value?: string) => (value?.startsWith('0001') || !value ? '—' : formatDate(value)),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 200,
      render: (_, record) => (
        <div className="inline-actions">
          <Popconfirm
            title={t('storage.volumeSnapshotRestoreConfirmTitle')}
            description={t('storage.volumeSnapshotRestoreConfirmDesc', { name: record.name })}
            okText={t('storage.volumeSnapshotRestore')}
            cancelText={t('common.cancel')}
            onConfirm={() => handleRestore(record.name)}
          >
            <Button size="small" type="link">
              {t('storage.volumeSnapshotRestore')}
            </Button>
          </Popconfirm>
          <Button size="small" type="link" onClick={() => openRename(record.name)}>
            {t('storage.volumeSnapshotRename')}
          </Button>
          <Popconfirm
            title={t('storage.volumeSnapshotDeleteConfirmTitle')}
            description={t('storage.volumeSnapshotDeleteConfirmDesc', { name: record.name })}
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
      <Modal
        open={Boolean(volume)}
        title={`${t('storage.volumeSnapshotsTitle')} · ${volumeName}`}
        width={760}
        footer={null}
        onCancel={onClose}
        destroyOnHidden
      >
        <Form<SnapshotFormValues> form={form} layout="inline" className="inline-form">
          <Form.Item
            name="name"
            rules={[{ required: true, message: t('storage.volumeSnapshotNameRequired') }]}
          >
            <Input
              placeholder={t('storage.volumeSnapshotNamePlaceholder')}
              style={{ width: 220 }}
            />
          </Form.Item>
          <Form.Item>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              loading={createMutation.isPending}
              onClick={() => void handleCreate()}
            >
              {t('storage.volumeSnapshotCreate')}
            </Button>
          </Form.Item>
        </Form>
        <div className="filter-bar">
          <div className="filter-spacer" />
          <Button icon={<ReloadOutlined />} onClick={() => void snapshotsQuery.refetch()}>
            {t('common.refresh')}
          </Button>
        </div>
        <QueryBoundary
          isLoading={snapshotsQuery.isLoading}
          isError={snapshotsQuery.isError}
          error={snapshotsQuery.error}
          onRetry={() => void snapshotsQuery.refetch()}
        >
          <Table<LxdVolumeSnapshot>
            rowKey="name"
            size="middle"
            pagination={false}
            dataSource={snapshotsQuery.data ?? []}
            columns={columns}
            locale={{ emptyText: t('storage.volumeSnapshotEmpty') }}
          />
        </QueryBoundary>
      </Modal>
      <Modal
        open={Boolean(renaming)}
        title={t('storage.volumeSnapshotRenameTitle')}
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
        <Form<SnapshotFormValues>
          form={renameForm}
          layout="vertical"
          requiredMark={false}
          className="modal-form"
        >
          <Form.Item
            name="name"
            label={t('storage.volumeSnapshotNewName')}
            rules={[{ required: true, message: t('storage.volumeSnapshotNameRequired') }]}
            style={{ marginBottom: 0 }}
          >
            <Input placeholder={t('storage.volumeSnapshotNewNamePlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
