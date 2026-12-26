import { App, Form, Input, Modal, Select } from 'antd';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';
import type { LxdClusterMember } from '@/shared/types/cluster';

import { useUpdateClusterMember } from '../queries';

interface EditMemberModalProps {
  open: boolean;
  member: LxdClusterMember | null;
  onClose: () => void;
}

interface EditMemberFormValues {
  description?: string;
  failure_domain?: string;
  roles?: string[];
}

const DEFAULT_ROLES = ['database', 'database-leader', 'database-standby', 'worker'];

export function EditMemberModal({ open, member, onClose }: EditMemberModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<EditMemberFormValues>();
  const updateMutation = useUpdateClusterMember();

  useEffect(() => {
    if (open && member) {
      form.setFieldsValue({
        description: member.description ?? '',
        failure_domain: member.failure_domain ?? '',
        roles: member.roles ?? [],
      });
    } else if (!open) {
      form.resetFields();
    }
  }, [open, member, form]);

  const handleSubmit = async () => {
    if (!member) {
      return;
    }
    const values = await form.validateFields();
    try {
      await updateMutation.mutateAsync({
        name: member.server_name,
        input: {
          description: values.description?.trim() ?? '',
          failure_domain: values.failure_domain?.trim() ?? '',
          roles: values.roles ?? [],
          config: member.config ?? {},
          groups: member.groups ?? [],
        },
      });
      message.success(t('cluster.memberUpdateSuccess'));
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  const roleOptions = Array.from(new Set([...DEFAULT_ROLES, ...(member?.roles ?? [])])).map(
    (role) => ({ value: role, label: role }),
  );

  return (
    <Modal
      open={open}
      title={t('cluster.memberEditTitle', { name: member?.server_name ?? '' })}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={updateMutation.isPending}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form<EditMemberFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
      >
        <Form.Item name="description" label={t('common.description')}>
          <Input placeholder={t('common.description')} />
        </Form.Item>
        <Form.Item name="failure_domain" label={t('cluster.memberFailureDomain')}>
          <Input placeholder={t('cluster.memberFailureDomainPlaceholder')} allowClear />
        </Form.Item>
        <Form.Item name="roles" label={t('cluster.memberRoles')} style={{ marginBottom: 0 }}>
          <Select mode="multiple" allowClear optionFilterProp="label" options={roleOptions} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
