import { App, Form, Input, Modal, Select } from 'antd';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';
import type { LxdClusterGroup } from '@/shared/types/cluster';

import { useUpdateClusterGroup } from '../queries';

interface EditGroupModalProps {
  open: boolean;
  group: LxdClusterGroup | null;
  memberNames: string[];
  onClose: () => void;
}

interface EditGroupFormValues {
  description?: string;
  members?: string[];
}

export function EditGroupModal({ open, group, memberNames, onClose }: EditGroupModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<EditGroupFormValues>();
  const updateMutation = useUpdateClusterGroup();

  useEffect(() => {
    if (open && group) {
      form.setFieldsValue({
        description: group.description ?? '',
        members: group.members ?? [],
      });
    } else if (!open) {
      form.resetFields();
    }
  }, [open, group, form]);

  const handleSubmit = async () => {
    if (!group) {
      return;
    }
    const values = await form.validateFields();
    try {
      await updateMutation.mutateAsync({
        name: group.name,
        input: {
          description: values.description?.trim() ?? '',
          members: values.members ?? [],
        },
      });
      message.success(t('cluster.groupUpdateSuccess'));
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  const options = Array.from(new Set([...memberNames, ...(group?.members ?? [])])).map((name) => ({
    value: name,
    label: name,
  }));

  return (
    <Modal
      open={open}
      title={t('cluster.groupEditTitle', { name: group?.name ?? '' })}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={updateMutation.isPending}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form<EditGroupFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
      >
        <Form.Item name="description" label={t('common.description')}>
          <Input placeholder={t('common.description')} />
        </Form.Item>
        <Form.Item name="members" label={t('cluster.groupMembers')} style={{ marginBottom: 0 }}>
          <Select mode="multiple" allowClear optionFilterProp="label" options={options} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
