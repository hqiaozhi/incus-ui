import { App, Alert, Form, Input, Modal, Select, Switch } from 'antd';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@/features/auth/authContext';
import { describeError } from '@/lib/errors';
import { ApiError } from '@/lib/http';
import type { AppUser, UserRole } from '@/shared/types/app';

import { useCreateUser, useUpdateUser } from '../queries';

interface UserFormModalProps {
  open: boolean;
  editing: AppUser | null;
  onClose: () => void;
}

interface UserFormValues {
  username: string;
  displayName?: string;
  oldPassword?: string;
  password?: string;
  confirmPassword?: string;
  role: UserRole;
  active: boolean;
}

export function UserFormModal({ open, editing, onClose }: UserFormModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { user: currentUser } = useAuth();
  const [form] = Form.useForm<UserFormValues>();
  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser();
  const isSelf = Boolean(editing && currentUser && editing.id === currentUser.id);

  useEffect(() => {
    if (!open) {
      return;
    }
    if (editing) {
      form.setFieldsValue({
        username: editing.username,
        displayName: editing.display_name,
        oldPassword: '',
        password: '',
        confirmPassword: '',
        role: editing.role,
        active: editing.active,
      });
    } else {
      form.resetFields();
    }
  }, [open, editing, form]);

  const handleSubmit = async () => {
    const values = await form.validateFields();
    try {
      if (editing) {
        const changingPassword = Boolean(
          values.oldPassword || values.password || values.confirmPassword,
        );
        await updateMutation.mutateAsync({
          id: editing.id,
          payload: {
            display_name: values.displayName?.trim() ?? '',
            role: values.role,
            active: values.active,
            ...(changingPassword
              ? {
                  old_password: values.oldPassword ?? '',
                  password: values.password ?? '',
                }
              : {}),
          },
        });
        message.success(t('users.updateSuccess'));
      } else {
        await createMutation.mutateAsync({
          username: values.username.trim(),
          password: values.password ?? '',
          display_name: values.displayName?.trim() ?? '',
          role: values.role,
        });
        message.success(t('users.createSuccess'));
      }
      form.resetFields();
      onClose();
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 400 &&
        /old password/i.test(error.message)
      ) {
        message.error(
          /required/i.test(error.message)
            ? t('users.oldPasswordRequired')
            : t('users.oldPasswordIncorrect'),
        );
        return;
      }
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  const handleCancel = () => {
    form.resetFields();
    onClose();
  };

  return (
    <Modal
      open={open}
      title={editing ? t('users.editTitle') : t('users.createTitle')}
      okText={editing ? t('common.save') : t('common.create')}
      cancelText={t('common.cancel')}
      confirmLoading={createMutation.isPending || updateMutation.isPending}
      onOk={() => void handleSubmit()}
      onCancel={handleCancel}
      destroyOnHidden
    >
      <Form<UserFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
        initialValues={{ role: 'user', active: true }}
      >
        <Form.Item
          name="username"
          label={t('users.username')}
          rules={[
            { required: true, message: t('users.usernameRequired') },
            {
              pattern: /^[a-zA-Z0-9][a-zA-Z0-9_.-]{2,31}$/,
              message: t('users.usernameInvalid'),
            },
          ]}
        >
          <Input placeholder={t('users.usernamePlaceholder')} disabled={Boolean(editing)} />
        </Form.Item>
        <Form.Item name="displayName" label={t('users.displayName')}>
          <Input placeholder={t('users.displayNamePlaceholder')} maxLength={64} />
        </Form.Item>
        {editing ? (
          isSelf ? (
            <Alert
              type="info"
              showIcon
              message={t('users.selfPasswordHint')}
              style={{ marginBottom: 16 }}
            />
          ) : (
            <>
              <Form.Item
                name="oldPassword"
                label={t('users.oldPassword')}
                dependencies={['password', 'confirmPassword']}
                rules={[
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      const hasNew = getFieldValue('password') || getFieldValue('confirmPassword');
                      if (hasNew && !value) {
                        return Promise.reject(new Error(t('users.oldPasswordRequired')));
                      }
                      return Promise.resolve();
                    },
                  }),
                ]}
              >
                <Input.Password
                  placeholder={t('users.oldPasswordEditPlaceholder')}
                  autoComplete="current-password"
                />
              </Form.Item>
              <Form.Item
                name="password"
                label={t('users.newPassword')}
                dependencies={['oldPassword', 'confirmPassword']}
                rules={[
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      const hasOld = getFieldValue('oldPassword');
                      const hasConfirm = getFieldValue('confirmPassword');
                      if (!value) {
                        if (hasOld || hasConfirm) {
                          return Promise.reject(new Error(t('users.newPasswordRequired')));
                        }
                        return Promise.resolve();
                      }
                      if (value.length < 8) {
                        return Promise.reject(new Error(t('users.passwordTooShort')));
                      }
                      return Promise.resolve();
                    },
                  }),
                ]}
              >
                <Input.Password
                  placeholder={t('users.newPasswordEditPlaceholder')}
                  autoComplete="new-password"
                />
              </Form.Item>
              <Form.Item
                name="confirmPassword"
                label={t('users.confirmPassword')}
                dependencies={['password']}
                rules={[
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      const newPassword = getFieldValue('password');
                      if (!newPassword && !value) {
                        return Promise.resolve();
                      }
                      if (!value) {
                        return Promise.reject(new Error(t('users.confirmPasswordRequired')));
                      }
                      if (value !== newPassword) {
                        return Promise.reject(new Error(t('users.passwordMismatch')));
                      }
                      return Promise.resolve();
                    },
                  }),
                ]}
              >
                <Input.Password
                  placeholder={t('users.confirmPasswordPlaceholder')}
                  autoComplete="new-password"
                />
              </Form.Item>
            </>
          )
        ) : (
          <Form.Item
            name="password"
            label={t('users.password')}
            rules={[
              { required: true, message: t('users.passwordRequired') },
              { min: 8, message: t('users.passwordTooShort') },
            ]}
          >
            <Input.Password
              placeholder={t('users.passwordPlaceholder')}
              autoComplete="new-password"
            />
          </Form.Item>
        )}
        <Form.Item
          name="role"
          label={t('users.role')}
          rules={[{ required: true, message: t('users.roleRequired') }]}
        >
          <Select
            options={[
              { value: 'user', label: t('users.roleUser') },
              { value: 'admin', label: t('users.roleAdmin') },
            ]}
          />
        </Form.Item>
        {editing ? (
          <Form.Item
            name="active"
            label={t('users.active')}
            valuePropName="checked"
            style={{ marginBottom: 0 }}
          >
            <Switch checkedChildren={t('users.enabled')} unCheckedChildren={t('users.disabled')} />
          </Form.Item>
        ) : null}
      </Form>
    </Modal>
  );
}
