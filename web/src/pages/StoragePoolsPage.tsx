import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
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
import { Link } from 'react-router-dom';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { PoolCapacityCell } from '@/features/storage/components/PoolCapacity';
import { useProjectContext } from '@/features/projects/projectContext';
import {
  useCreateStoragePool,
  useDeleteStoragePool,
  useStoragePools,
} from '@/features/storage/queries';
import { describeError } from '@/lib/errors';
import { nextAvailableName } from '@/lib/naming';
import type { LxdStoragePool } from '@/shared/types/storage';

interface PoolFormValues {
  name: string;
  driver: string;
  source?: string;
}

const DRIVERS = ['dir', 'lvm', 'zfs', 'btrfs'];

export function StoragePoolsPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const poolsQuery = useStoragePools(project);
  const createMutation = useCreateStoragePool();
  const deleteMutation = useDeleteStoragePool();
  const [form] = Form.useForm<PoolFormValues>();
  const [open, setOpen] = useState(false);
  const defaultName = useMemo(
    () =>
      nextAvailableName(
        'pool',
        (poolsQuery.data ?? []).map((pool) => pool.name),
      ),
    [poolsQuery.data],
  );

  const handleCreate = async () => {
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        name: values.name.trim(),
        driver: values.driver,
        source: values.source,
      });
      message.success(t('storage.poolCreateSuccess'));
      form.resetFields();
      setOpen(false);
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  const handleDelete = (name: string) => {
    deleteMutation.mutate(name, {
      onSuccess: () => message.success(t('storage.poolDeleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const columns: TableProps<LxdStoragePool>['columns'] = [
    {
      title: t('storage.poolName'),
      dataIndex: 'name',
      render: (name: string) => <Link to={`/storage/${encodeURIComponent(name)}`}>{name}</Link>,
    },
    {
      title: t('storage.driver'),
      dataIndex: 'driver',
      width: 120,
      render: (driver: string) => <Tag variant="filled">{driver}</Tag>,
    },
    {
      title: t('storage.capacity'),
      key: 'capacity',
      width: 250,
      render: (_, record) => <PoolCapacityCell pool={record.name} />,
    },
    {
      title: t('storage.poolSource'),
      key: 'source',
      render: (_, record) => <span className="mono">{record.config?.source ?? '—'}</span>,
    },
    {
      title: t('storage.usedBy'),
      key: 'usedBy',
      width: 100,
      render: (_, record) => record.used_by?.length ?? 0,
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 100,
      render: (_, record) => (
        <Popconfirm
          title={t('storage.poolDeleteConfirmTitle')}
          description={t('storage.poolDeleteConfirmDesc', { name: record.name })}
          okText={t('common.delete')}
          cancelText={t('common.cancel')}
          okButtonProps={{ danger: true }}
          onConfirm={() => handleDelete(record.name)}
        >
          <Button size="small" danger type="link">
            {t('storage.poolDelete')}
          </Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('storage.title')}
        subtitle={t('storage.subtitle')}
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => void poolsQuery.refetch()}>
              {t('common.refresh')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
              {t('storage.createPool')}
            </Button>
          </>
        }
      />
      <Card className="apple-card table-card">
        <QueryBoundary
          isLoading={poolsQuery.isLoading}
          isError={poolsQuery.isError}
          error={poolsQuery.error}
          onRetry={() => void poolsQuery.refetch()}
        >
          <Table<LxdStoragePool>
            rowKey="name"
            dataSource={poolsQuery.data ?? []}
            columns={columns}
            pagination={false}
            locale={{ emptyText: t('common.noData') }}
          />
        </QueryBoundary>
      </Card>
      <Modal
        open={open}
        title={t('storage.poolCreateTitle')}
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
        <Form<PoolFormValues>
          form={form}
          layout="vertical"
          requiredMark={false}
          className="modal-form"
          initialValues={{ driver: 'dir', name: defaultName }}
        >
          <Form.Item
            name="name"
            label={t('storage.poolName')}
            rules={[
              { required: true, message: t('storage.poolNameRequired') },
              { pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, message: t('instances.nameInvalid') },
            ]}
          >
            <Input placeholder={t('storage.poolNamePlaceholder')} />
          </Form.Item>
          <Form.Item name="driver" label={t('storage.driver')}>
            <Select options={DRIVERS.map((driver) => ({ value: driver, label: driver }))} />
          </Form.Item>
          <Form.Item name="source" label={t('storage.poolSource')} style={{ marginBottom: 0 }}>
            <Input placeholder={t('storage.poolSourcePlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
