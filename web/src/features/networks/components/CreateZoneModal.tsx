import { App, Form, Input, Modal } from 'antd';
import { useTranslation } from 'react-i18next';

import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';

import { useCreateZone } from '../zonesQueries';

interface CreateZoneModalProps {
  open: boolean;
  onClose: () => void;
}

interface ZoneFormValues {
  name: string;
  description?: string;
}

export function CreateZoneModal({ open, onClose }: CreateZoneModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<ZoneFormValues>();
  const createMutation = useCreateZone(project);

  const handleSubmit = async () => {
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        name: values.name.trim(),
        description: values.description,
      });
      message.success(t('networks.zoneCreateSuccess'));
      form.resetFields();
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={t('networks.zoneCreateTitle')}
      okText={t('common.create')}
      cancelText={t('common.cancel')}
      confirmLoading={createMutation.isPending}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form<ZoneFormValues> form={form} layout="vertical" requiredMark={false}>
        <Form.Item
          name="name"
          label={t('networks.zoneName')}
          rules={[
            { required: true, message: t('networks.zoneNameRequired') },
            {
              pattern: /^[a-zA-Z0-9]([a-zA-Z0-9.-]*[a-zA-Z0-9])?$/,
              message: t('networks.zoneNameInvalid'),
            },
          ]}
        >
          <Input placeholder={t('networks.zoneNamePlaceholder')} />
        </Form.Item>
        <Form.Item name="description" label={t('common.description')}>
          <Input placeholder={t('networks.zoneDescriptionPlaceholder')} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
