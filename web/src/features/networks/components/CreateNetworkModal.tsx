import { App, Form, Input, Modal, Select, Switch } from 'antd';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';

import { useProjectContext } from '../../projects/projectContext';
import { useCreateNetwork } from '../queries';

interface CreateNetworkModalProps {
  open: boolean;
  onClose: () => void;
}

interface NetworkFormValues {
  name: string;
  ipv4Mode: 'auto' | 'none';
  ipv4Nat: boolean;
  ipv6Mode: 'auto' | 'none';
}

export function CreateNetworkModal({ open, onClose }: CreateNetworkModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<NetworkFormValues>();
  const createMutation = useCreateNetwork(project);

  const handleCreate = async () => {
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        name: values.name.trim(),
        ipv4Mode: values.ipv4Mode,
        ipv4Nat: values.ipv4Nat,
        ipv6Mode: values.ipv6Mode,
      });
      message.success(t('networks.createSuccess'));
      form.resetFields();
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={t('networks.createTitle')}
      okText={t('common.create')}
      cancelText={t('common.cancel')}
      confirmLoading={createMutation.isPending}
      onOk={() => void handleCreate()}
      onCancel={() => {
        form.resetFields();
        onClose();
      }}
      destroyOnHidden
    >
      <Form<NetworkFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
        initialValues={{ ipv4Mode: 'auto', ipv4Nat: true, ipv6Mode: 'none' }}
      >
        <Form.Item
          name="name"
          label={t('networks.name')}
          rules={[
            { required: true, message: t('networks.nameRequired') },
            { pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, message: t('instances.nameInvalid') },
          ]}
        >
          <Input placeholder={t('networks.namePlaceholder')} />
        </Form.Item>
        <Form.Item name="ipv4Mode" label={t('networks.ipv4Mode')}>
          <Select
            options={[
              { value: 'auto', label: t('networks.ipv4Auto') },
              { value: 'none', label: t('networks.ipv4None') },
            ]}
          />
        </Form.Item>
        <Form.Item name="ipv4Nat" label={t('networks.ipv4Nat')} valuePropName="checked">
          <Switch />
        </Form.Item>
        <Form.Item name="ipv6Mode" label={t('networks.ipv6Mode')} style={{ marginBottom: 0 }}>
          <Select
            options={[
              { value: 'auto', label: t('networks.ipv6Auto') },
              { value: 'none', label: t('networks.ipv6None') },
            ]}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
