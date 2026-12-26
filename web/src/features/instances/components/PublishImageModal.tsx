import { App, Form, Input, Modal, Switch } from 'antd';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';

import { usePublishInstanceImage } from '../queries';

interface PublishImageModalProps {
  open: boolean;
  project: string;
  instanceName: string;
  onClose: () => void;
}

interface PublishFormValues {
  alias?: string;
  description?: string;
  public?: boolean;
}

export function PublishImageModal({
  open,
  project,
  instanceName,
  onClose,
}: PublishImageModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<PublishFormValues>();
  const publishMutation = usePublishInstanceImage(project, instanceName);

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        alias: `${instanceName}-image`,
        description: '',
        public: false,
      });
    } else {
      form.resetFields();
    }
  }, [open, instanceName, form]);

  const handleSubmit = async () => {
    const values = await form.validateFields();
    try {
      await publishMutation.mutateAsync({
        alias: values.alias?.trim() || undefined,
        description: values.description?.trim() || undefined,
        public: values.public ?? false,
      });
      message.success(t('instances.publishSuccess'));
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'instances.actionFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={t('instances.publishTitle')}
      okText={t('instances.publishConfirm')}
      cancelText={t('common.cancel')}
      confirmLoading={publishMutation.isPending}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form<PublishFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
      >
        <Form.Item
          name="alias"
          label={t('instances.publishAlias')}
          rules={[
            {
              pattern: /^[a-zA-Z0-9][a-zA-Z0-9_./:-]*$/,
              message: t('instances.publishAliasInvalid'),
            },
          ]}
        >
          <Input placeholder={t('instances.publishAliasPlaceholder')} allowClear />
        </Form.Item>
        <Form.Item name="description" label={t('instances.publishDescription')}>
          <Input placeholder={t('instances.publishDescriptionPlaceholder')} />
        </Form.Item>
        <Form.Item
          name="public"
          label={t('instances.publishPublic')}
          valuePropName="checked"
          style={{ marginBottom: 0 }}
        >
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}
