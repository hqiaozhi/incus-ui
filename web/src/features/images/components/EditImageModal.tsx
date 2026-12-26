import { App, Form, Input, Modal, Switch } from 'antd';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import type { LxdImage } from '@/shared/types/image';

import { useUpdateImage } from '../queries';

interface EditImageModalProps {
  open: boolean;
  image: LxdImage | null;
  onClose: () => void;
}

interface EditImageFormValues {
  description?: string;
  public?: boolean;
  autoUpdate?: boolean;
}

export function EditImageModal({ open, image, onClose }: EditImageModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<EditImageFormValues>();
  const updateMutation = useUpdateImage(project);

  useEffect(() => {
    if (open && image) {
      form.setFieldsValue({
        description: image.properties?.description ?? '',
        public: image.public ?? false,
        autoUpdate: image.auto_update ?? false,
      });
    } else if (!open) {
      form.resetFields();
    }
  }, [open, image, form]);

  const handleSubmit = async () => {
    if (!image) {
      return;
    }
    const values = await form.validateFields();
    try {
      await updateMutation.mutateAsync({
        fingerprint: image.fingerprint,
        image: {
          properties: image.properties,
          expires_at: image.expires_at,
          profiles: image.profiles,
        },
        input: {
          description: values.description?.trim(),
          public: values.public ?? false,
          autoUpdate: values.autoUpdate ?? false,
        },
      });
      message.success(t('images.editSuccess'));
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={t('images.editTitle')}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={updateMutation.isPending}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form<EditImageFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
      >
        <Form.Item name="description" label={t('common.description')}>
          <Input placeholder={t('common.description')} />
        </Form.Item>
        <Form.Item name="public" label={t('images.public')} valuePropName="checked">
          <Switch />
        </Form.Item>
        <Form.Item
          name="autoUpdate"
          label={t('images.autoUpdate')}
          valuePropName="checked"
          style={{ marginBottom: 0 }}
        >
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}
