import { App, Form, Input, Modal, Select, Switch } from 'antd';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';

import { useImages } from '../../images/queries';
import { useProfiles } from '../../profiles/queries';
import { useCreateInstance } from '../queries';

interface CreateInstanceModalProps {
  open: boolean;
  project: string;
  onClose: () => void;
  onCreated?: (name: string) => void;
}

interface CreateInstanceValues {
  name: string;
  image: string;
  profile: string;
  startAfter: boolean;
}

export function CreateInstanceModal({
  open,
  project,
  onClose,
  onCreated,
}: CreateInstanceModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<CreateInstanceValues>();
  const imagesQuery = useImages(project);
  const profilesQuery = useProfiles(project);
  const createMutation = useCreateInstance(project);

  const images = imagesQuery.data ?? [];
  const profiles = profilesQuery.data ?? [];

  const imageOptions = images.map((image) => ({
    value: image.fingerprint,
    label: `${image.aliases[0]?.name ?? image.properties?.description ?? image.fingerprint.slice(0, 12)} · ${
      image.type === 'virtual-machine' ? t('instances.typeVm') : t('instances.typeContainer')
    } · ${image.architecture}`,
  }));

  const profileOptions = profiles.map((profile) => ({
    value: profile.name,
    label: profile.name,
  }));

  const handleOk = async () => {
    const values = await form.validateFields();
    const selectedImage = images.find((image) => image.fingerprint === values.image);
    try {
      await createMutation.mutateAsync({
        input: {
          name: values.name.trim(),
          type: selectedImage?.type ?? 'container',
          fingerprint: values.image,
          profile: values.profile,
        },
        startAfter: values.startAfter,
      });
      message.success(t('instances.createSuccess'));
      form.resetFields();
      onClose();
      onCreated?.(values.name.trim());
    } catch (error) {
      message.error(describeError(error, t, 'instances.createFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={t('instances.createTitle')}
      okText={t('common.create')}
      cancelText={t('common.cancel')}
      confirmLoading={createMutation.isPending}
      onOk={() => void handleOk()}
      onCancel={() => {
        form.resetFields();
        onClose();
      }}
      destroyOnHidden
    >
      <Form<CreateInstanceValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
        initialValues={{ profile: 'default', startAfter: true }}
      >
        <Form.Item
          name="name"
          label={t('instances.name')}
          rules={[
            { required: true, message: t('instances.nameRequired') },
            {
              pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/,
              message: t('instances.nameInvalid'),
            },
          ]}
        >
          <Input placeholder={t('instances.namePlaceholder')} />
        </Form.Item>
        <Form.Item
          name="image"
          label={t('instances.image')}
          rules={[{ required: true, message: t('instances.imageRequired') }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            loading={imagesQuery.isLoading}
            options={imageOptions}
            placeholder={t('instances.imagePlaceholder')}
          />
        </Form.Item>
        <Form.Item name="profile" label={t('instances.profile')}>
          <Select loading={profilesQuery.isLoading} options={profileOptions} />
        </Form.Item>
        <Form.Item
          name="startAfter"
          label={t('instances.startAfterCreate')}
          valuePropName="checked"
        >
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}
