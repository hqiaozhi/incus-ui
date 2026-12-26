import { App, Form, Input, Modal } from 'antd';
import { useTranslation } from 'react-i18next';

import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import type { LxdStorageVolume } from '@/shared/types/storage';

import { useUpdateVolume } from '../queries';

interface EditVolumeModalProps {
  pool: string;
  volume: LxdStorageVolume;
  onClose: () => void;
}

interface EditVolumeFormValues {
  description?: string;
  size?: string;
}

export function EditVolumeModal({ pool, volume, onClose }: EditVolumeModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<EditVolumeFormValues>();
  const updateMutation = useUpdateVolume(project);

  const handleSave = async () => {
    const values = await form.validateFields();
    try {
      await updateMutation.mutateAsync({
        pool,
        name: volume.name,
        config: volume.config,
        description: values.description,
        size: values.size,
      });
      message.success(t('storage.volumeUpdateSuccess'));
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  return (
    <Modal
      open
      title={t('storage.volumeEditTitle')}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={updateMutation.isPending}
      onOk={() => void handleSave()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form<EditVolumeFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
        initialValues={{
          description: volume.description ?? '',
          size: volume.config?.size ?? '',
        }}
      >
        <Form.Item label={t('storage.volumeName')}>
          <Input value={volume.name} disabled />
        </Form.Item>
        <Form.Item name="description" label={t('storage.volumeDescription')}>
          <Input placeholder={t('storage.volumeDescriptionPlaceholder')} />
        </Form.Item>
        <Form.Item
          name="size"
          label={t('storage.volumeSize')}
          style={{ marginBottom: 0 }}
        >
          <Input placeholder={t('storage.volumeSizePlaceholder')} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
