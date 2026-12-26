import { App, Form, Input, Modal, Select, Switch } from 'antd';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';
import type { LxdCertificateType } from '@/shared/types/certificate';

import { useAddCertificate } from '../queries';

interface AddCertificateModalProps {
  open: boolean;
  onClose: () => void;
}

interface CertificateFormValues {
  name: string;
  type: LxdCertificateType;
  description?: string;
  restricted: boolean;
  projects?: string;
  certificate: string;
}

export function AddCertificateModal({ open, onClose }: AddCertificateModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<CertificateFormValues>();
  const addMutation = useAddCertificate();
  const restricted = Form.useWatch('restricted', form);

  const handleSubmit = async () => {
    const values = await form.validateFields();
    const projects = (values.projects ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (values.restricted && projects.length === 0) {
      message.error(t('certificates.projectsRequired'));
      return;
    }
    try {
      await addMutation.mutateAsync({
        name: values.name.trim(),
        type: values.type,
        description: values.description,
        restricted: values.restricted,
        projects,
        certificate: values.certificate,
      });
      message.success(t('certificates.addSuccess'));
      form.resetFields();
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={t('certificates.addTitle')}
      width={640}
      okText={t('common.create')}
      cancelText={t('common.cancel')}
      confirmLoading={addMutation.isPending}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form<CertificateFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={{ type: 'client', restricted: false, projects: 'default' }}
      >
        <Form.Item
          name="name"
          label={t('certificates.name')}
          rules={[{ required: true, message: t('certificates.nameRequired') }]}
        >
          <Input placeholder={t('certificates.namePlaceholder')} />
        </Form.Item>
        <Form.Item name="type" label={t('certificates.type')}>
          <Select
            options={[
              { value: 'client', label: t('certificates.typeClient') },
              { value: 'server', label: t('certificates.typeServer') },
            ]}
          />
        </Form.Item>
        <Form.Item name="description" label={t('certificates.description')}>
          <Input placeholder={t('certificates.descriptionPlaceholder')} />
        </Form.Item>
        <Form.Item name="restricted" label={t('certificates.restricted')} valuePropName="checked">
          <Switch />
        </Form.Item>
        {restricted ? (
          <Form.Item
            name="projects"
            label={t('certificates.projects')}
            rules={[{ required: true, message: t('certificates.projectsRequired') }]}
          >
            <Input placeholder={t('certificates.projectsPlaceholder')} />
          </Form.Item>
        ) : null}
        <Form.Item
          name="certificate"
          label={t('certificates.certificate')}
          rules={[
            { required: true, message: t('certificates.certificateRequired') },
            {
              validator: async (_, value?: string) => {
                if (value && !value.includes('BEGIN CERTIFICATE')) {
                  throw new Error(t('certificates.certificateInvalid'));
                }
              },
            },
          ]}
        >
          <Input.TextArea rows={8} placeholder={t('certificates.certificatePlaceholder')} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
