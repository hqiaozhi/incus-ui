import { App, Form, Input, Modal } from 'antd';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';
import { ApiError } from '@/lib/http';

import { changePasswordRequest } from '../api';

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
}

interface ChangePasswordValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export function ChangePasswordModal({ open, onClose }: ChangePasswordModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<ChangePasswordValues>();

  const handleOk = async () => {
    const values = await form.validateFields();
    try {
      await changePasswordRequest(values.currentPassword, values.newPassword);
      message.success(t('auth.passwordChanged'));
      form.resetFields();
      onClose();
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) {
        message.error(t('auth.currentPasswordIncorrect'));
        return;
      }
      message.error(describeError(error, t, 'auth.changePasswordFailed'));
    }
  };

  const handleCancel = () => {
    form.resetFields();
    onClose();
  };

  return (
    <Modal
      open={open}
      title={t('auth.changePassword')}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      onOk={() => void handleOk()}
      onCancel={handleCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" requiredMark={false} className="modal-form">
        <Form.Item
          name="currentPassword"
          label={t('auth.currentPassword')}
          rules={[{ required: true, message: t('auth.passwordRequired') }]}
        >
          <Input.Password
            placeholder={t('auth.currentPasswordPlaceholder')}
            autoComplete="current-password"
          />
        </Form.Item>
        <Form.Item
          name="newPassword"
          label={t('auth.newPassword')}
          rules={[
            { required: true, message: t('auth.passwordRequired') },
            { min: 8, message: t('auth.passwordTooShort') },
          ]}
        >
          <Input.Password
            placeholder={t('auth.newPasswordPlaceholder')}
            autoComplete="new-password"
          />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label={t('auth.confirmPassword')}
          dependencies={['newPassword']}
          rules={[
            { required: true, message: t('auth.passwordRequired') },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || getFieldValue('newPassword') === value) {
                  return Promise.resolve();
                }
                return Promise.reject(new Error(t('auth.passwordMismatch')));
              },
            }),
          ]}
        >
          <Input.Password
            placeholder={t('auth.confirmPasswordPlaceholder')}
            autoComplete="new-password"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
