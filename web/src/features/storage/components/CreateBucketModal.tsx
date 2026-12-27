import { Alert, App, Form, Input, Modal, Select } from 'antd';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';
import { nextAvailableName } from '@/lib/naming';

import { useProjectContext } from '../../projects/projectContext';
import { isBucketCompatibleDriver } from '../api';
import { useBuckets, useCreateBucket, useStoragePools } from '../queries';

interface CreateBucketModalProps {
  open: boolean;
  onClose: () => void;
}

interface BucketFormValues {
  pool: string;
  name: string;
  description?: string;
}

export function CreateBucketModal({ open, onClose }: CreateBucketModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<BucketFormValues>();
  const poolsQuery = useStoragePools(project);
  const bucketsQuery = useBuckets(project);
  const createMutation = useCreateBucket(project);

  const compatiblePools = useMemo(
    () => (poolsQuery.data ?? []).filter((pool) => isBucketCompatibleDriver(pool.driver)),
    [poolsQuery.data],
  );
  const defaultName = useMemo(
    () =>
      nextAvailableName(
        'bucket',
        (bucketsQuery.data ?? []).map((bucket) => bucket.name),
      ),
    [bucketsQuery.data],
  );

  useEffect(() => {
    if (open && compatiblePools.length > 0 && !form.getFieldValue('pool')) {
      form.setFieldValue('pool', compatiblePools[0].name);
    }
  }, [open, compatiblePools, form]);

  const handleCreate = async () => {
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        pool: values.pool,
        name: values.name.trim(),
        description: values.description,
      });
      message.success(t('storage.bucketCreateSuccess'));
      form.resetFields();
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={t('storage.bucketCreateTitle')}
      okText={t('common.create')}
      cancelText={t('common.cancel')}
      confirmLoading={createMutation.isPending}
      okButtonProps={{ disabled: compatiblePools.length === 0 }}
      onOk={() => void handleCreate()}
      onCancel={() => {
        form.resetFields();
        onClose();
      }}
      destroyOnHidden
    >
      {compatiblePools.length === 0 ? (
        <Alert type="info" showIcon message={t('storage.bucketNoCompatiblePool')} />
      ) : (
        <Form<BucketFormValues>
          form={form}
          layout="vertical"
          requiredMark={false}
          className="modal-form"
          initialValues={{ name: defaultName, pool: compatiblePools[0]?.name ?? '' }}
        >
          <Form.Item
            name="pool"
            label={t('storage.bucketPool')}
            rules={[{ required: true, message: t('storage.bucketPoolRequired') }]}
          >
            <Select
              options={compatiblePools.map((pool) => ({
                value: pool.name,
                label: `${pool.name} (${pool.driver})`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="name"
            label={t('storage.bucketName')}
            rules={[
              { required: true, message: t('storage.bucketNameRequired') },
              { pattern: /^[a-z0-9][a-z0-9-]*$/, message: t('instances.nameInvalid') },
            ]}
          >
            <Input placeholder={t('storage.bucketNamePlaceholder')} />
          </Form.Item>
          <Form.Item name="description" label={t('common.description')} style={{ marginBottom: 0 }}>
            <Input placeholder={t('storage.bucketDescriptionPlaceholder')} />
          </Form.Item>
        </Form>
      )}
    </Modal>
  );
}
