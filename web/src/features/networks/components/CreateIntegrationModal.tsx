import { App, Form, Input, Modal, Select } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';
import { nextAvailableName } from '@/lib/naming';

import { useCreateIntegration, useIntegrations } from '../zonesQueries';

interface CreateIntegrationModalProps {
  open: boolean;
  onClose: () => void;
}

interface IntegrationFormValues {
  name: string;
  type: string;
  description?: string;
}

/** Incus 6.0 支持的集成类型为 ovn。 */
const INTEGRATION_TYPES = ['ovn'];

export function CreateIntegrationModal({ open, onClose }: CreateIntegrationModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<IntegrationFormValues>();
  const createMutation = useCreateIntegration();
  const integrationsQuery = useIntegrations();
  const defaultName = useMemo(
    () =>
      nextAvailableName(
        'integration',
        (integrationsQuery.data ?? []).map((integration) => integration.name),
      ),
    [integrationsQuery.data],
  );

  const handleSubmit = async () => {
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        name: values.name.trim(),
        type: values.type,
        description: values.description,
      });
      message.success(t('networks.integrationCreateSuccess'));
      form.resetFields();
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={t('networks.integrationCreateTitle')}
      okText={t('common.create')}
      cancelText={t('common.cancel')}
      confirmLoading={createMutation.isPending}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form<IntegrationFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={{ type: 'ovn', name: defaultName }}
      >
        <Form.Item
          name="name"
          label={t('networks.integrationName')}
          rules={[{ required: true, message: t('networks.integrationNameRequired') }]}
        >
          <Input placeholder={t('networks.integrationNamePlaceholder')} />
        </Form.Item>
        <Form.Item
          name="type"
          label={t('networks.integrationType')}
          rules={[{ required: true, message: t('networks.integrationTypeRequired') }]}
        >
          <Select options={INTEGRATION_TYPES.map((value) => ({ value, label: value }))} />
        </Form.Item>
        <Form.Item name="description" label={t('common.description')}>
          <Input placeholder={t('networks.integrationDescriptionPlaceholder')} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
