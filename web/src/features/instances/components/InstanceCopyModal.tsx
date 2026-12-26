import { App, Form, Input, Modal, Select } from 'antd';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';

import { useCopyInstance } from '../queries';

interface InstanceCopyModalProps {
  open: boolean;
  project: string;
  instanceName: string;
  onClose: () => void;
  onDone: (name: string, targetProject: string) => void;
}

interface CopyFormValues {
  name: string;
  targetProject?: string;
}

export function InstanceCopyModal({
  open,
  project,
  instanceName,
  onClose,
  onDone,
}: InstanceCopyModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { projects } = useProjectContext();
  const [form] = Form.useForm<CopyFormValues>();
  const copyMutation = useCopyInstance(project);

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        name: `${instanceName}-copy`,
        targetProject: project,
      });
    } else {
      form.resetFields();
    }
  }, [open, instanceName, project, form]);

  const handleSubmit = async () => {
    const values = await form.validateFields();
    const targetProject = values.targetProject || project;
    try {
      await copyMutation.mutateAsync({
        name: instanceName,
        input: { name: values.name.trim(), targetProject },
      });
      message.success(t('instances.copySuccess'));
      onClose();
      onDone(values.name.trim(), targetProject);
    } catch (error) {
      message.error(describeError(error, t, 'instances.actionFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={t('instances.copyTitle')}
      okText={t('instances.copyConfirm')}
      cancelText={t('common.cancel')}
      confirmLoading={copyMutation.isPending}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form<CopyFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
      >
        <Form.Item
          name="name"
          label={t('instances.copyNewName')}
          rules={[
            { required: true, message: t('instances.nameRequired') },
            { pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, message: t('instances.nameInvalid') },
          ]}
        >
          <Input placeholder={t('instances.namePlaceholder')} />
        </Form.Item>
        <Form.Item
          name="targetProject"
          label={t('instances.copyTargetProject')}
          style={{ marginBottom: 0 }}
        >
          <Select
            options={
              projects.length > 0
                ? projects.map((item) => ({ value: item.name, label: item.name }))
                : [{ value: project, label: project }]
            }
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
