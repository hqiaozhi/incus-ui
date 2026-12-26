import { PlusOutlined } from '@ant-design/icons';
import { App, Button, Divider, Form, Input, Modal, Popconfirm, Select, Table, Tag } from 'antd';
import { useTranslation } from 'react-i18next';

import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { describeError } from '@/lib/errors';
import type { LxdStorageBucketKey } from '@/shared/types/storage';

import { useProjectContext } from '../../projects/projectContext';
import { useBucketKeys, useCreateBucketKey, useDeleteBucketKey } from '../queries';

export interface BucketRef {
  name: string;
  pool: string;
}

interface BucketKeysModalProps {
  bucket: BucketRef | null;
  onClose: () => void;
}

interface KeyFormValues {
  name: string;
  role: 'read-only' | 'read-write';
  description?: string;
}

export function BucketKeysModal({ bucket, onClose }: BucketKeysModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<KeyFormValues>();
  const keysQuery = useBucketKeys(project, bucket);
  const createMutation = useCreateBucketKey(project);
  const deleteMutation = useDeleteBucketKey(project);

  const handleCreate = async () => {
    if (!bucket) {
      return;
    }
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        pool: bucket.pool,
        bucket: bucket.name,
        input: {
          name: values.name.trim(),
          role: values.role,
          description: values.description,
        },
      });
      message.success(t('storage.bucketKeyCreateSuccess'));
      form.resetFields();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  const handleDelete = (key: string) => {
    if (!bucket) {
      return;
    }
    deleteMutation.mutate(
      { pool: bucket.pool, bucket: bucket.name, key },
      {
        onSuccess: () => message.success(t('storage.bucketKeyDeleteSuccess')),
        onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
      },
    );
  };

  return (
    <Modal
      open={Boolean(bucket)}
      title={
        bucket ? `${t('storage.bucketKeysTitle')} · ${bucket.name}` : t('storage.bucketKeysTitle')
      }
      width={780}
      footer={<Button onClick={onClose}>{t('common.close')}</Button>}
      onCancel={onClose}
      destroyOnHidden
    >
      <QueryBoundary
        isLoading={keysQuery.isLoading}
        isError={keysQuery.isError}
        error={keysQuery.error}
        onRetry={() => void keysQuery.refetch()}
      >
        <Table<LxdStorageBucketKey>
          rowKey="name"
          size="small"
          dataSource={keysQuery.data ?? []}
          pagination={false}
          locale={{ emptyText: t('storage.bucketKeysEmpty') }}
          columns={[
            { title: t('storage.bucketKeyName'), dataIndex: 'name' },
            {
              title: t('storage.bucketKeyRole'),
              dataIndex: 'role',
              width: 120,
              render: (role: string) => <Tag variant="filled">{role}</Tag>,
            },
            {
              title: t('storage.bucketAccessKey'),
              dataIndex: 'access-key',
              render: (value?: string) => <span className="mono">{value || '—'}</span>,
            },
            {
              title: t('storage.bucketSecretKey'),
              dataIndex: 'secret-key',
              render: (value?: string) => <span className="mono">{value || '—'}</span>,
            },
            {
              title: t('common.actions'),
              key: 'actions',
              width: 80,
              render: (_, record) => (
                <Popconfirm
                  title={t('storage.bucketKeyDeleteConfirmTitle')}
                  description={t('storage.bucketKeyDeleteConfirmDesc', { name: record.name })}
                  okText={t('common.delete')}
                  cancelText={t('common.cancel')}
                  okButtonProps={{ danger: true }}
                  onConfirm={() => handleDelete(record.name)}
                >
                  <Button size="small" danger type="link">
                    {t('storage.bucketKeyDelete')}
                  </Button>
                </Popconfirm>
              ),
            },
          ]}
        />
      </QueryBoundary>
      <Divider titlePlacement="start" style={{ margin: '16px 0 12px' }}>
        {t('storage.bucketKeyCreate')}
      </Divider>
      <Form<KeyFormValues>
        form={form}
        layout="inline"
        initialValues={{ role: 'read-only' }}
        onFinish={() => void handleCreate()}
        style={{ rowGap: 8 }}
      >
        <Form.Item
          name="name"
          rules={[{ required: true, message: t('storage.bucketKeyNameRequired') }]}
        >
          <Input placeholder={t('storage.bucketKeyNamePlaceholder')} style={{ width: 180 }} />
        </Form.Item>
        <Form.Item name="role">
          <Select
            style={{ width: 140 }}
            options={[
              { value: 'read-only', label: t('storage.bucketKeyRoleReadOnly') },
              { value: 'read-write', label: t('storage.bucketKeyRoleReadWrite') },
            ]}
          />
        </Form.Item>
        <Form.Item name="description">
          <Input placeholder={t('common.description')} style={{ width: 180 }} />
        </Form.Item>
        <Form.Item>
          <Button
            type="primary"
            htmlType="submit"
            icon={<PlusOutlined />}
            loading={createMutation.isPending}
          >
            {t('storage.bucketKeyCreate')}
          </Button>
        </Form.Item>
      </Form>
    </Modal>
  );
}
