import { App, Form, Input, Modal } from 'antd';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';

import { useRenameSnapshot } from '../queries';

interface SnapshotRenameModalProps {
  project: string;
  instanceName: string;
  snapshotName: string | null;
  onClose: () => void;
}

interface RenameFormValues {
  name: string;
}

export function SnapshotRenameModal({
  project,
  instanceName,
  snapshotName,
  onClose,
}: SnapshotRenameModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<RenameFormValues>();
  const renameMutation = useRenameSnapshot(project, instanceName);

  useEffect(() => {
    if (snapshotName) {
      form.setFieldsValue({ name: snapshotName });
    } else {
      form.resetFields();
    }
  }, [snapshotName, form]);

  const handleSubmit = async () => {
    if (!snapshotName) {
      return;
    }
    const values = await form.validateFields();
    try {
      await renameMutation.mutateAsync({
        snapshotName,
        newName: values.name.trim(),
      });
      message.success(t('instances.snapshotRenameSuccess'));
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'instances.actionFailed'));
    }
  };

  return (
    <Modal
      open={Boolean(snapshotName)}
      title={t('instances.snapshotRenameTitle')}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={renameMutation.isPending}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form<RenameFormValues> form={form} layout="vertical" requiredMark={false}>
        <Form.Item
          name="name"
          label={t('instances.snapshotName')}
          rules={[
            { required: true, message: t('instances.snapshotRenameRequired') },
            { pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, message: t('instances.nameInvalid') },
          ]}
        >
          <Input placeholder={t('instances.snapshotRenamePlaceholder')} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
