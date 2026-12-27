import { App, Form, Input, Modal } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';
import { nextAvailableName } from '@/lib/naming';

import { useProjectContext } from '../../projects/projectContext';
import { useCreateNetworkAcl, useNetworkAcls } from '../queries';

interface CreateNetworkAclModalProps {
  open: boolean;
  onClose: () => void;
}

interface AclFormValues {
  name: string;
  description?: string;
}

export function CreateNetworkAclModal({ open, onClose }: CreateNetworkAclModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<AclFormValues>();
  const createMutation = useCreateNetworkAcl(project);
  const aclsQuery = useNetworkAcls(project);
  const defaultName = useMemo(
    () =>
      nextAvailableName(
        'acl',
        (aclsQuery.data ?? []).map((acl) => acl.name),
      ),
    [aclsQuery.data],
  );

  const handleCreate = async () => {
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        name: values.name.trim(),
        description: values.description,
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
        initialValues={{ name: defaultName }}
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
        <Form.Item
          name="description"
          label={t('networks.aclDescription')}
          style={{ marginBottom: 0 }}
        >
          <Input placeholder={t('networks.aclDescriptionPlaceholder')} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
