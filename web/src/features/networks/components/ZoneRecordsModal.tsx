import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import {
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Table,
  type TableProps,
} from 'antd';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import type { LxdNetworkZoneRecord } from '@/shared/types/network';

import { useCreateZoneRecord, useDeleteZoneRecord, useZoneRecords } from '../zonesQueries';

interface ZoneRecordsModalProps {
  zone: string | null;
  onClose: () => void;
}

interface RecordFormValues {
  name: string;
  type: string;
  value: string;
  ttl?: number;
}

const RECORD_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'SRV', 'NS', 'PTR'];

export function ZoneRecordsModal({ zone, onClose }: ZoneRecordsModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<RecordFormValues>();
  const recordsQuery = useZoneRecords(project, zone ?? undefined);
  const createMutation = useCreateZoneRecord(project);
  const deleteMutation = useDeleteZoneRecord(project);

  useEffect(() => {
    if (!zone) {
      form.resetFields();
    }
  }, [zone, form]);

  const handleCreate = async () => {
    if (!zone) {
      return;
    }
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        zone,
        name: values.name.trim(),
        entries: [{ type: values.type, value: values.value.trim(), ttl: values.ttl ?? undefined }],
      });
      message.success(t('networks.zoneRecordCreateSuccess'));
      form.resetFields();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  const handleDelete = (recordName: string) => {
    if (!zone) {
      return;
    }
    deleteMutation.mutate(
      { zone, recordName },
      {
        onSuccess: () => message.success(t('networks.zoneRecordDeleteSuccess')),
        onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
      },
    );
  };

  const columns: TableProps<LxdNetworkZoneRecord>['columns'] = [
    {
      title: t('networks.zoneRecordName'),
      dataIndex: 'name',
      width: 140,
      render: (value: string) => <span className="mono">{value}</span>,
    },
    {
      title: t('networks.zoneRecordType'),
      key: 'entries',
      render: (_, record) => (
        <div className="address-list">
          {(record.entries ?? []).map((entry, index) => (
            <span key={`${entry.type}-${entry.value}-${index}`} className="mono">
              {entry.type} {entry.value}
              {entry.ttl ? ` (TTL ${entry.ttl})` : ''}
            </span>
          ))}
        </div>
      ),
    },
    {
      title: t('common.description'),
      dataIndex: 'description',
      render: (value?: string) => value || '—',
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 90,
      render: (_, record) => (
        <Popconfirm
          title={t('networks.zoneRecordDeleteConfirmTitle')}
          description={t('networks.zoneRecordDeleteConfirmDesc', { name: record.name })}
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
      open={Boolean(zone)}
      title={t('networks.zoneRecordsFor', { name: zone ?? '' })}
      width={860}
      footer={null}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form<RecordFormValues>
        form={form}
        layout="inline"
        initialValues={{ type: 'A', ttl: 300 }}
        className="inline-form"
      >
        <Form.Item
          name="name"
          rules={[{ required: true, message: t('networks.zoneRecordNameRequired') }]}
        >
          <Input placeholder={t('networks.zoneRecordNamePlaceholder')} style={{ width: 130 }} />
        </Form.Item>
        <Form.Item name="type">
          <Select
            style={{ width: 92 }}
            options={RECORD_TYPES.map((value) => ({ value, label: value }))}
          />
        </Form.Item>
        <Form.Item
          name="value"
          rules={[{ required: true, message: t('networks.zoneRecordValueRequired') }]}
        >
          <Input placeholder={t('networks.zoneRecordValuePlaceholder')} style={{ width: 200 }} />
        </Form.Item>
        <Form.Item name="ttl">
          <InputNumber min={0} style={{ width: 92 }} placeholder="TTL" />
        </Form.Item>
        <Form.Item>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            loading={createMutation.isPending}
            onClick={() => void handleCreate()}
          >
            {t('networks.zoneRecordCreate')}
          </Button>
        </Form.Item>
      </Form>
      <div className="filter-bar">
        <div className="filter-spacer" />
        <Button icon={<ReloadOutlined />} onClick={() => void recordsQuery.refetch()}>
          {t('common.refresh')}
        </Button>
      </div>
      <QueryBoundary
        isLoading={recordsQuery.isLoading}
        isError={recordsQuery.isError}
        error={recordsQuery.error}
        onRetry={() => void recordsQuery.refetch()}
      >
        <Table<LxdNetworkZoneRecord>
          rowKey="name"
          size="middle"
          pagination={false}
          dataSource={recordsQuery.data ?? []}
          columns={columns}
          locale={{ emptyText: t('networks.zoneRecordEmpty') }}
        />
      </QueryBoundary>
    </Modal>
  );
}
