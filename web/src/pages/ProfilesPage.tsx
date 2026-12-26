import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import {
  App,
  Button,
  Card,
  Form,
  Input,
  Modal,
  Popconfirm,
  Table,
  Tag,
  type TableProps,
} from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import { useCreateProfile, useDeleteProfile, useProfiles } from '@/features/profiles/queries';
import { describeError } from '@/lib/errors';
import type { LxdProfile } from '@/shared/types/profile';

interface ProfileFormValues {
  name: string;
  description?: string;
}

export function ProfilesPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const profilesQuery = useProfiles(project);
  const createMutation = useCreateProfile(project);
  const deleteMutation = useDeleteProfile(project);
  const [form] = Form.useForm<ProfileFormValues>();
  const [open, setOpen] = useState(false);

  const handleCreate = async () => {
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        name: values.name.trim(),
        description: values.description?.trim() ?? '',
      });
      message.success(t('profiles.createSuccess'));
      form.resetFields();
      setOpen(false);
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  const handleDelete = (name: string) => {
    deleteMutation.mutate(name, {
      onSuccess: () => message.success(t('profiles.deleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const columns: TableProps<LxdProfile>['columns'] = [
    {
      title: t('profiles.name'),
      dataIndex: 'name',
      render: (name: string) => (
        <Link to={`/profiles/${encodeURIComponent(name)}`}>
          {name}
          {name === 'default' ? (
            <Tag variant="filled" color="blue" style={{ marginInlineStart: 8 }}>
              {t('profiles.defaultTag')}
            </Tag>
          ) : null}
        </Link>
      ),
    },
    {
      title: t('profiles.description'),
      dataIndex: 'description',
      render: (value: string) => value || '—',
    },
    {
      title: t('profiles.devices'),
      key: 'devices',
      width: 140,
      render: (_, record) =>
        t('profiles.devicesCount', { count: Object.keys(record.devices ?? {}).length }),
    },
    {
      title: t('profiles.usedBy'),
      key: 'usedBy',
      width: 110,
      render: (_, record) => record.used_by?.length ?? 0,
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 100,
      render: (_, record) => (
        <Popconfirm
          title={t('profiles.deleteConfirmTitle')}
          description={t('profiles.deleteConfirmDesc', { name: record.name })}
          okText={t('common.delete')}
          cancelText={t('common.cancel')}
          okButtonProps={{ danger: true }}
          disabled={record.name === 'default'}
          onConfirm={() => handleDelete(record.name)}
        >
          <Button size="small" danger type="link" disabled={record.name === 'default'}>
            {t('profiles.delete')}
          </Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('profiles.title')}
        subtitle={t('profiles.subtitle')}
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => void profilesQuery.refetch()}>
              {t('common.refresh')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
              {t('profiles.create')}
            </Button>
          </>
        }
      />
      <Card className="apple-card table-card">
        <QueryBoundary
          isLoading={profilesQuery.isLoading}
          isError={profilesQuery.isError}
          error={profilesQuery.error}
          onRetry={() => void profilesQuery.refetch()}
        >
          <Table<LxdProfile>
            rowKey="name"
            dataSource={profilesQuery.data ?? []}
            columns={columns}
            pagination={false}
            locale={{ emptyText: t('common.noData') }}
          />
        </QueryBoundary>
      </Card>
      <Modal
        open={open}
        title={t('profiles.createTitle')}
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
        <Form<ProfileFormValues>
          form={form}
          layout="vertical"
          requiredMark={false}
          className="modal-form"
        >
          <Form.Item
            name="name"
            label={t('profiles.name')}
            rules={[
              { required: true, message: t('profiles.nameRequired') },
              { pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, message: t('instances.nameInvalid') },
            ]}
          >
            <Input placeholder={t('profiles.namePlaceholder')} />
          </Form.Item>
          <Form.Item name="description" label={t('profiles.description')}>
            <Input.TextArea rows={3} placeholder={t('profiles.descriptionPlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
