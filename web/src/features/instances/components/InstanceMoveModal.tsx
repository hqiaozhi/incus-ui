import { Alert, App, Form, Input, Modal, Select } from 'antd';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import type { LxdInstanceStatus } from '@/shared/types/instance';

import { useMoveInstance } from '../queries';

interface InstanceMoveModalProps {
  open: boolean;
  project: string;
  instanceName: string;
  status: LxdInstanceStatus;
  onClose: () => void;
  onDone: (name: string, targetProject: string) => void;
}

interface MoveFormValues {
  name: string;
  targetProject?: string;
  targetPool?: string;
}

export function InstanceMoveModal({
  open,
  project,
  instanceName,
  status,
  onClose,
  onDone,
}: InstanceMoveModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { projects } = useProjectContext();
  const [form] = Form.useForm<MoveFormValues>();
  const moveMutation = useMoveInstance(project);

  useEffect(() => {
    if (open) {
      form.setFieldsValue({
        name: instanceName,
        targetProject: project,
        targetPool: '',
      });
    } else {
      form.resetFields();
    }
  }, [open, instanceName, project, form]);

  const handleSubmit = async () => {
    const values = await form.validateFields();
    const newName = values.name.trim();
    const targetProject = values.targetProject || project;
    const targetPool = values.targetPool?.trim();
    if (newName === instanceName && targetProject === project && !targetPool) {
      message.warning(t('instances.moveNoChange'));
      return;
    }
    try {
      await moveMutation.mutateAsync({
        name: instanceName,
        input: { name: newName, targetProject, targetPool },
      });
      message.success(t('instances.moveSuccess'));
      onClose();
      onDone(newName, targetProject);
    } catch (error) {
      message.error(describeError(error, t, 'instances.actionFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={t('instances.moveTitle')}
      okText={t('instances.moveConfirm')}
      cancelText={t('common.cancel')}
      confirmLoading={moveMutation.isPending}
      okButtonProps={{ disabled: status !== 'Stopped' }}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
      destroyOnHidden
    >
      {status !== 'Stopped' ? (
        <Alert
          type="warning"
          showIcon
          message={t('instances.moveNeedStopped')}
          style={{ marginBottom: 16 }}
        />
      ) : null}
      <Form<MoveFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
      >
        <Form.Item
          name="name"
          label={t('instances.moveNewName')}
          rules={[
            { required: true, message: t('instances.nameRequired') },
            { pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, message: t('instances.nameInvalid') },
          ]}
        >
          <Input placeholder={t('instances.namePlaceholder')} />
        </Form.Item>
        <Form.Item name="targetProject" label={t('instances.moveTargetProject')}>
          <Select
            options={
              projects.length > 0
                ? projects.map((item) => ({ value: item.name, label: item.name }))
                : [{ value: project, label: project }]
            }
          />
        </Form.Item>
        <Form.Item
          name="targetPool"
          label={t('instances.moveTargetPool')}
          style={{ marginBottom: 0 }}
        >
          <Input placeholder={t('instances.moveTargetPoolPlaceholder')} allowClear />
        </Form.Item>
      </Form>
    </Modal>
  );
}
