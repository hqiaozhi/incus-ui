import { PlusOutlined } from '@ant-design/icons';
import { Alert, App, Button, Form, Input, Modal, Popconfirm, Table, Tag, type TableProps } from 'antd';
import { useTranslation } from 'react-i18next';

import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useAuth } from '@/features/auth/authContext';
import { describeError } from '@/lib/errors';

import type { ImageRegistry } from '../registries';
import { useCreateRegistry, useDeleteRegistry, useRegistries } from '../queries';

interface ImageRegistriesModalProps {
  open: boolean;
  onClose: () => void;
}

interface RegistryFormValues {
  name: string;
  url: string;
  description?: string;
}

export function ImageRegistriesModal({ open, onClose }: ImageRegistriesModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [form] = Form.useForm<RegistryFormValues>();
  const registriesQuery = useRegistries();
  const createMutation = useCreateRegistry();
  const deleteMutation = useDeleteRegistry();

  const handleAdd = async () => {
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        name: values.name,
        url: values.url,
        description: values.description,
      });
      message.success(t('images.registryAddSuccess'));
      form.resetFields();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  const handleDelete = (name: string) => {
    deleteMutation.mutate(name, {
      onSuccess: () => message.success(t('images.registryDeleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const columns: TableProps<ImageRegistry>['columns'] = [
    {
      title: t('images.registryName'),
      dataIndex: 'name',
      render: (name: string, record) => (
        <span className="registry-name">
          <span>{name}</span>
          {record.builtin ? (
            <Tag variant="filled" color="blue">
              {t('images.registryBuiltin')}
            </Tag>
          ) : null}
        </span>
      ),
    },
    {
      title: t('images.registryUrl'),
      dataIndex: 'url',
      render: (url: string) => <span className="mono">{url}</span>,
    },
    { title: t('images.description'), dataIndex: 'description' },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 90,
      render: (_, record) =>
        record.builtin || !isAdmin ? (
          <span>—</span>
        ) : (
          <Popconfirm
            title={t('images.registryDeleteConfirmTitle')}
            description={t('images.registryDeleteConfirmDesc', { name: record.name })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record.name)}
          >
            <Button size="small" danger type="link" loading={deleteMutation.isPending}>
              {t('images.delete')}
            </Button>
          </Popconfirm>
        ),
    },
  ];

  return (
    <Modal
      open={open}
      title={t('images.registryTitle')}
      footer={null}
      width={820}
      onCancel={onClose}
      destroyOnHidden
    >
      {!isAdmin ? (
        <Alert
          type="info"
          showIcon
          className="registry-hint"
          message={t('images.registryAdminOnly')}
        />
      ) : (
        <Form<RegistryFormValues>
          form={form}
          layout="inline"
          className="registry-add-form"
          onFinish={() => void handleAdd()}
        >
          <Form.Item
            name="name"
            rules={[
              { required: true, message: t('images.registryNameRequired') },
              { pattern: /^[A-Za-z0-9._-]+$/, message: t('images.registryNameInvalid') },
            ]}
          >
            <Input placeholder={t('images.registryNamePlaceholder')} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item
            name="url"
            rules={[{ required: true, message: t('images.registryUrlRequired') }]}
          >
            <Input placeholder={t('images.registryUrlPlaceholder')} style={{ width: 280 }} />
          </Form.Item>
          <Form.Item name="description">
            <Input placeholder={t('images.registryDescriptionPlaceholder')} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              icon={<PlusOutlined />}
              loading={createMutation.isPending}
            >
              {t('images.registryAdd')}
            </Button>
          </Form.Item>
        </Form>
      )}
      <div className="form-hint registry-hint">{t('images.registryHint')}</div>
      <QueryBoundary
        isLoading={registriesQuery.isLoading}
        isError={registriesQuery.isError}
        error={registriesQuery.error}
        onRetry={() => void registriesQuery.refetch()}
      >
        <Table<ImageRegistry>
          rowKey="name"
          size="small"
          dataSource={registriesQuery.data ?? []}
          columns={columns}
          pagination={false}
          locale={{ emptyText: t('images.registryEmpty') }}
        />
      </QueryBoundary>
    </Modal>
  );
}
