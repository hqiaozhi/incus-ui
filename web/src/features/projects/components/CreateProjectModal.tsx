import { App, Checkbox, Form, Input, Modal } from 'antd';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';

import { useCreateProject } from '../queries';

interface CreateProjectModalProps {
  open: boolean;
  onClose: () => void;
}

interface ProjectFormValues {
  name: string;
  description?: string;
  images: boolean;
  profiles: boolean;
  storageVolumes: boolean;
  networks: boolean;
}

export function CreateProjectModal({ open, onClose }: CreateProjectModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<ProjectFormValues>();
  const createMutation = useCreateProject();

  const handleCreate = async () => {
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        name: values.name.trim(),
        description: values.description?.trim() ?? '',
        features: {
          images: values.images,
          profiles: values.profiles,
          storageVolumes: values.storageVolumes,
          networks: values.networks,
        },
      });
      message.success(t('projects.createSuccess'));
      form.resetFields();
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={t('projects.createTitle')}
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
      <Form<ProjectFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
        initialValues={{ images: true, profiles: true, storageVolumes: true, networks: false }}
      >
        <Form.Item
          name="name"
          label={t('projects.name')}
          rules={[
            { required: true, message: t('projects.nameRequired') },
            { pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, message: t('instances.nameInvalid') },
          ]}
        >
          <Input placeholder={t('projects.namePlaceholder')} />
        </Form.Item>
        <Form.Item name="description" label={t('projects.description')}>
          <Input.TextArea rows={2} placeholder={t('projects.descriptionPlaceholder')} />
        </Form.Item>
        <Form.Item label={t('projects.features')} style={{ marginBottom: 0 }}>
          <div className="inline-actions">
            <Form.Item name="images" valuePropName="checked" noStyle>
              <Checkbox>{t('projects.featureImages')}</Checkbox>
            </Form.Item>
            <Form.Item name="profiles" valuePropName="checked" noStyle>
              <Checkbox>{t('projects.featureProfiles')}</Checkbox>
            </Form.Item>
            <Form.Item name="storageVolumes" valuePropName="checked" noStyle>
              <Checkbox>{t('projects.featureStorageVolumes')}</Checkbox>
            </Form.Item>
            <Form.Item name="networks" valuePropName="checked" noStyle>
              <Checkbox>{t('projects.featureNetworks')}</Checkbox>
            </Form.Item>
          </div>
        </Form.Item>
      </Form>
    </Modal>
  );
}
