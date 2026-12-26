import { Alert, App, Form, Input, Modal } from 'antd';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';
import type { BackendProfile, BackendProfilePayload } from '@/shared/types/app';

import { useCreateBackendProfile, useUpdateBackendProfile } from '../queries';

interface BackendProfileModalProps {
  open: boolean;
  profile: BackendProfile | null;
  onClose: () => void;
}

interface BackendProfileFormValues {
  backend_url: string;
  client_cert_pem?: string;
  client_key_pem?: string;
  server_cert_pem?: string;
}

export function BackendProfileModal({ open, profile, onClose }: BackendProfileModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<BackendProfileFormValues>();
  const createMutation = useCreateBackendProfile();
  const updateMutation = useUpdateBackendProfile();
  const isEdit = profile !== null;
  const pending = createMutation.isPending || updateMutation.isPending;

  useEffect(() => {
    if (!open) return;
    form.setFieldsValue({
      backend_url: profile?.backend_url ?? '',
      client_cert_pem: '',
      client_key_pem: '',
      server_cert_pem: '',
    });
  }, [form, open, profile]);

  const handleSubmit = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) return;
    const payload: BackendProfilePayload = { backend_url: values.backend_url.trim() };
    const cert = values.client_cert_pem?.trim();
    const key = values.client_key_pem?.trim();
    const server = values.server_cert_pem?.trim();
    if (cert) payload.client_cert_pem = cert;
    if (key) payload.client_key_pem = key;
    if (server) payload.server_cert_pem = server;
    try {
      if (profile) {
        await updateMutation.mutateAsync({ id: profile.id, payload });
        message.success(t('certificates.editApiSuccess'));
      } else {
        await createMutation.mutateAsync(payload);
        message.success(t('certificates.addApiSuccess'));
      }
      form.resetFields();
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={isEdit ? t('certificates.editApiService') : t('certificates.addApiService')}
      width={680}
      okText={isEdit ? t('common.save') : t('common.create')}
      cancelText={t('common.cancel')}
      confirmLoading={pending}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
      destroyOnHidden
    >
      {isEdit ? (
        <Alert
          type="info"
          showIcon
          message={t('certificates.editPemHint')}
          style={{ marginBottom: 16 }}
        />
      ) : null}
      <Form<BackendProfileFormValues> form={form} layout="vertical" requiredMark={false}>
        <Form.Item
          name="backend_url"
          label={t('settings.backendUrl')}
          rules={[
            { required: true, message: t('settings.backendUrlRequired') },
            { pattern: /^https?:\/\/.+/, message: t('settings.backendUrlInvalid') },
          ]}
        >
          <Input placeholder={t('settings.backendUrlPlaceholder')} />
        </Form.Item>
        <Form.Item
          name="client_cert_pem"
          label={t('settings.clientCertPem')}
          rules={isEdit ? undefined : [{ required: true, message: t('settings.certRequired') }]}
        >
          <Input.TextArea
            rows={4}
            placeholder={t(isEdit ? 'settings.pemPlaceholder' : 'settings.pemUploadPlaceholder')}
          />
        </Form.Item>
        <Form.Item
          name="client_key_pem"
          label={t('settings.clientKeyPem')}
          rules={isEdit ? undefined : [{ required: true, message: t('settings.certRequired') }]}
        >
          <Input.TextArea
            rows={4}
            placeholder={t(isEdit ? 'settings.pemPlaceholder' : 'settings.pemUploadPlaceholder')}
          />
        </Form.Item>
        <Form.Item
          name="server_cert_pem"
          label={t('settings.serverCertPem')}
          rules={isEdit ? undefined : [{ required: true, message: t('settings.certRequired') }]}
        >
          <Input.TextArea
            rows={4}
            placeholder={t(isEdit ? 'settings.pemPlaceholder' : 'settings.pemUploadPlaceholder')}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
