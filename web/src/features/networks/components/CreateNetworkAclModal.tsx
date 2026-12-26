import { App, Form, Input, Modal, Select } from 'antd';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';

import { useProjectContext } from '../../projects/projectContext';
import { useCreateNetworkAcl } from '../queries';

interface CreateNetworkAclModalProps {
  open: boolean;
  onClose: () => void;
}

type AclAction = 'allow' | 'reject' | 'drop';

interface AclFormValues {
  name: string;
  description?: string;
  defaultIngressAction?: AclAction;
  defaultEgressAction?: AclAction;
}

export function CreateNetworkAclModal({ open, onClose }: CreateNetworkAclModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<AclFormValues>();
  const createMutation = useCreateNetworkAcl(project);

  const actions = [
    { value: 'allow', label: t('networks.aclActionAllow') },
    { value: 'reject', label: t('networks.aclActionReject') },
    { value: 'drop', label: t('networks.aclActionDrop') },
  ];

  const handleCreate = async () => {
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        name: values.name.trim(),
        description: values.description,
        defaultIngressAction: values.defaultIngressAction,
        defaultEgressAction: values.defaultEgressAction,
      });
      message.success(t('networks.aclCreateSuccess'));
      form.resetFields();
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={t('networks.aclCreateTitle')}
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
      <Form<AclFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
      >
        <Form.Item
          name="name"
          label={t('networks.aclName')}
          rules={[
            { required: true, message: t('networks.aclNameRequired') },
            { pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, message: t('instances.nameInvalid') },
          ]}
        >
          <Input placeholder={t('networks.aclNamePlaceholder')} />
        </Form.Item>
        <Form.Item name="description" label={t('networks.aclDescription')}>
          <Input placeholder={t('networks.aclDescriptionPlaceholder')} />
        </Form.Item>
        <Form.Item name="defaultIngressAction" label={t('networks.aclDefaultIngress')}>
          <Select allowClear placeholder={t('networks.aclDefaultKeep')} options={actions} />
        </Form.Item>
        <Form.Item
          name="defaultEgressAction"
          label={t('networks.aclDefaultEgress')}
          style={{ marginBottom: 0 }}
        >
          <Select allowClear placeholder={t('networks.aclDefaultKeep')} options={actions} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
