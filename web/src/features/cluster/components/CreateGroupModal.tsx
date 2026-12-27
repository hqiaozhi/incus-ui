import { App, Form, Input, Modal, Select } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';
import { nextAvailableName } from '@/lib/naming';

import { useClusterGroups, useCreateClusterGroup } from '../queries';

interface CreateGroupModalProps {
  open: boolean;
  memberNames: string[];
  onClose: () => void;
}

interface GroupFormValues {
  name: string;
  description?: string;
  members?: string[];
}

export function CreateGroupModal({ open, memberNames, onClose }: CreateGroupModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<GroupFormValues>();
  const createMutation = useCreateClusterGroup();
  const groupsQuery = useClusterGroups();
  const defaultName = useMemo(
    () =>
      nextAvailableName(
        'group',
        (groupsQuery.data ?? []).map((group) => group.name),
      ),
    [groupsQuery.data],
  );

  const handleCreate = async () => {
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        name: values.name.trim(),
        description: values.description,
        members: values.members ?? [],
      });
      message.success(t('cluster.groupCreateSuccess'));
      form.resetFields();
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={t('cluster.groupCreateTitle')}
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
      <Form<GroupFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
        initialValues={{ name: defaultName }}
      >
        <Form.Item
          name="name"
          label={t('cluster.groupName')}
          rules={[
            { required: true, message: t('cluster.groupNameRequired') },
            { pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, message: t('instances.nameInvalid') },
          ]}
        >
          <Input placeholder={t('cluster.groupNamePlaceholder')} />
        </Form.Item>
        <Form.Item name="description" label={t('common.description')}>
          <Input placeholder={t('cluster.groupDescriptionPlaceholder')} />
        </Form.Item>
        <Form.Item name="members" label={t('cluster.groupMembers')} style={{ marginBottom: 0 }}>
          <Select
            mode="multiple"
            allowClear
            placeholder={t('cluster.groupMembersPlaceholder')}
            options={memberNames.map((name) => ({ value: name, label: name }))}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
