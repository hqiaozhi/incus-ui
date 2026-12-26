import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import {
  App,
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Table,
  Tag,
  Tooltip,
  type TableProps,
} from 'antd';
import { useTranslation } from 'react-i18next';

import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import { shortFingerprint } from '@/lib/format';
import type { LxdImageAliasEntry } from '@/shared/types/image';

import { useCreateImageAlias, useDeleteImageAlias, useImageAliases, useImages } from '../queries';

interface ImageAliasesModalProps {
  open: boolean;
  onClose: () => void;
}

interface AliasFormValues {
  name: string;
  target: string;
  description?: string;
}

export function ImageAliasesModal({ open, onClose }: ImageAliasesModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<AliasFormValues>();
  const aliasesQuery = useImageAliases(project, open);
  const imagesQuery = useImages(project);
  const createMutation = useCreateImageAlias(project);
  const deleteMutation = useDeleteImageAlias(project);

  const handleCreate = async () => {
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        name: values.name.trim(),
        target: values.target,
        description: values.description,
      });
      message.success(t('images.aliasCreateSuccess'));
      form.resetFields();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  const handleDelete = (name: string) => {
    deleteMutation.mutate(name, {
      onSuccess: () => message.success(t('images.aliasDeleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const imageOptions = (imagesQuery.data ?? []).map((image) => ({
    value: image.fingerprint,
    label: image.aliases?.[0]?.name
      ? `${image.aliases[0].name} (${shortFingerprint(image.fingerprint)})`
      : (image.properties?.description ?? shortFingerprint(image.fingerprint)),
  }));

  const columns: TableProps<LxdImageAliasEntry>['columns'] = [
    { title: t('images.aliasName'), dataIndex: 'name' },
    {
      title: t('images.aliasTarget'),
      dataIndex: 'target',
      render: (value: string) => (
        <Tooltip title={value}>
          <span className="fingerprint">{shortFingerprint(value)}</span>
        </Tooltip>
      ),
    },
    {
      title: t('images.type'),
      dataIndex: 'type',
      width: 100,
      render: (value?: string) => <Tag variant="filled">{value ?? 'container'}</Tag>,
    },
    {
      title: t('common.description'),
      dataIndex: 'description',
      render: (value?: string) => value || '—',
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 80,
      render: (_, record) => (
        <Popconfirm
          title={t('images.aliasDeleteConfirmTitle')}
          description={t('images.aliasDeleteConfirmDesc', { name: record.name })}
          okText={t('common.delete')}
          cancelText={t('common.cancel')}
          okButtonProps={{ danger: true }}
          onConfirm={() => handleDelete(record.name)}
        >
          <Button size="small" danger type="link">
            {t('common.delete')}
          </Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <Modal
      open={open}
      title={t('images.aliasesTitle')}
      width={820}
      footer={null}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form<AliasFormValues> form={form} layout="inline" className="inline-form">
        <Form.Item name="name" rules={[{ required: true, message: t('images.aliasNameRequired') }]}>
          <Input placeholder={t('images.aliasNamePlaceholder')} style={{ width: 160 }} />
        </Form.Item>
        <Form.Item
          name="target"
          rules={[{ required: true, message: t('images.aliasTargetRequired') }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            placeholder={t('images.aliasTarget')}
            style={{ width: 230 }}
            options={imageOptions}
          />
        </Form.Item>
        <Form.Item name="description">
          <Input placeholder={t('images.aliasDescriptionPlaceholder')} style={{ width: 180 }} />
        </Form.Item>
        <Form.Item>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            loading={createMutation.isPending}
            onClick={() => void handleCreate()}
          >
            {t('images.aliasesCreate')}
          </Button>
        </Form.Item>
      </Form>
      <div className="filter-bar">
        <div className="filter-spacer" />
        <Button icon={<ReloadOutlined />} onClick={() => void aliasesQuery.refetch()}>
          {t('common.refresh')}
        </Button>
      </div>
      <QueryBoundary
        isLoading={aliasesQuery.isLoading}
        isError={aliasesQuery.isError}
        error={aliasesQuery.error}
        onRetry={() => void aliasesQuery.refetch()}
      >
        <Table<LxdImageAliasEntry>
          rowKey="name"
          size="middle"
          pagination={false}
          dataSource={aliasesQuery.data ?? []}
          columns={columns}
          locale={{ emptyText: t('images.aliasEmpty') }}
        />
      </QueryBoundary>
    </Modal>
  );
}
