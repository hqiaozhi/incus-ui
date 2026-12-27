import { PlusOutlined } from '@ant-design/icons';
import {
  App,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Table,
  Tag,
  type TableProps,
} from 'antd';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import { nextAvailableName } from '@/lib/naming';
import { formatDate } from '@/lib/format';
import type { LxdStorageVolume } from '@/shared/types/storage';

import { useCreateVolume, useDeleteVolume, useVolumes } from '../queries';
import { EditVolumeModal } from './EditVolumeModal';
import { VolumeSnapshotsModal } from './VolumeSnapshotsModal';

interface VolumeFormValues {
  name: string;
  contentType: 'filesystem' | 'block';
}

export function VolumeTableCard({ pool }: { pool: string }) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const volumesQuery = useVolumes(project, pool);
  const createMutation = useCreateVolume(project, pool);
  const deleteMutation = useDeleteVolume(project, pool);
  const [form] = Form.useForm<VolumeFormValues>();
  const [open, setOpen] = useState(false);
  const [snapshotsVolume, setSnapshotsVolume] = useState<{
    pool: string;
    name: string;
  } | null>(null);
  const [editingVolume, setEditingVolume] = useState<LxdStorageVolume | null>(null);
  const defaultName = useMemo(
    () =>
      nextAvailableName(
        'volume',
        (volumesQuery.data ?? []).map((volume) => volume.name),
      ),
    [volumesQuery.data],
  );

  const handleCreate = async () => {
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        name: values.name.trim(),
        contentType: values.contentType,
      });
      message.success(t('storage.volumeCreateSuccess'));
      form.resetFields();
      setOpen(false);
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  const handleDelete = (record: LxdStorageVolume) => {
    deleteMutation.mutate(
      { type: record.type, name: record.name },
      {
        onSuccess: () => message.success(t('storage.volumeDeleteSuccess')),
        onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
      },
    );
  };

  const columns: TableProps<LxdStorageVolume>['columns'] = [
    { title: t('storage.volumeName'), dataIndex: 'name' },
    {
      title: t('storage.volumeType'),
      dataIndex: 'type',
      width: 120,
      render: (value: string) => <Tag variant="filled">{value}</Tag>,
    },
    { title: t('storage.contentTypeLabel'), dataIndex: 'content_type', width: 120 },
    {
      title: t('storage.volumeSize'),
      key: 'size',
      width: 110,
      render: (_, record) => record.config?.size ?? '—',
    },
    {
      title: t('common.created'),
      dataIndex: 'created_at',
      width: 150,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('storage.usedBy'),
      key: 'usedBy',
      width: 90,
      render: (_, record) => record.used_by?.length ?? 0,
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 190,
      render: (_, record) => (
        <div className="inline-actions">
          <Button size="small" type="link" onClick={() => setEditingVolume(record)}>
            {t('common.edit')}
          </Button>
          <Button
            size="small"
            type="link"
            onClick={() => setSnapshotsVolume({ pool, name: record.name })}
          >
            {t('storage.volumeSnapshots')}
          </Button>
          <Popconfirm
            title={t('storage.volumeDeleteConfirmTitle')}
            description={t('storage.volumeDeleteConfirmDesc', { name: record.name })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record)}
          >
            <Button size="small" danger type="link">
              {t('storage.volumeDelete')}
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <>
      <Card
        className="apple-card table-card"
        title={t('storage.volumeTitle')}
        extra={
          <Button icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            {t('storage.createVolume')}
          </Button>
        }
      >
        <QueryBoundary
          isLoading={volumesQuery.isLoading}
          isError={volumesQuery.isError}
          error={volumesQuery.error}
          onRetry={() => void volumesQuery.refetch()}
        >
          <Table<LxdStorageVolume>
            rowKey={(record) => `${record.type}-${record.name}`}
            dataSource={(volumesQuery.data ?? []).filter((volume) => volume.type === 'custom')}
            columns={columns}
            pagination={false}
            locale={{ emptyText: t('storage.volumeEmpty') }}
          />
        </QueryBoundary>
      </Card>
      <Modal
        open={open}
        title={t('storage.volumeCreateTitle')}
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
        <Form<VolumeFormValues>
          form={form}
          layout="vertical"
          requiredMark={false}
          className="modal-form"
          initialValues={{ contentType: 'filesystem', name: defaultName }}
        >
          <Form.Item
            name="name"
            label={t('storage.volumeName')}
            rules={[
              { required: true, message: t('storage.volumeNameRequired') },
              { pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, message: t('instances.nameInvalid') },
            ]}
          >
            <Input placeholder={t('storage.volumeNamePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="contentType"
            label={t('storage.contentType')}
            style={{ marginBottom: 0 }}
          >
            <Select
              options={[
                { value: 'filesystem', label: t('storage.filesystem') },
                { value: 'block', label: t('storage.block') },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
      <VolumeSnapshotsModal volume={snapshotsVolume} onClose={() => setSnapshotsVolume(null)} />
      {editingVolume ? (
        <EditVolumeModal
          pool={pool}
          volume={editingVolume}
          onClose={() => setEditingVolume(null)}
        />
      ) : null}
    </>
  );
}
