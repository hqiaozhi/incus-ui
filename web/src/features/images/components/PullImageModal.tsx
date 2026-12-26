import { App, Form, Input, Modal } from 'antd';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';

import { useProjectContext } from '../../projects/projectContext';
import { usePullImage } from '../queries';

interface PullImageModalProps {
  open: boolean;
  onClose: () => void;
}

interface PullFormValues {
  server: string;
  alias: string;
}

const DEFAULT_SERVER = 'https://mirrors.iscas.ac.cn/lxc-images';

export function PullImageModal({ open, onClose }: PullImageModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<PullFormValues>();
  const pullMutation = usePullImage(project);

  const handlePull = async () => {
    const values = await form.validateFields();
    try {
      await pullMutation.mutateAsync({
        server: values.server.trim(),
        alias: values.alias.trim(),
      });
      message.success(t('images.pullSuccess'));
      form.resetFields();
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={t('images.pullTitle')}
      okText={t('images.pull')}
      cancelText={t('common.cancel')}
      confirmLoading={pullMutation.isPending}
      onOk={() => void handlePull()}
      onCancel={() => {
        form.resetFields();
        onClose();
      }}
      destroyOnHidden
    >
      <Form<PullFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
        initialValues={{ server: DEFAULT_SERVER }}
      >
        <Form.Item
          name="server"
          label={t('images.pullServer')}
          rules={[{ required: true, message: t('images.pullServerRequired') }]}
        >
          <Input placeholder={t('images.pullServerPlaceholder')} />
        </Form.Item>
        <Form.Item
          name="alias"
          label={t('images.pullAlias')}
          rules={[{ required: true, message: t('images.pullAliasRequired') }]}
          style={{ marginBottom: 0 }}
        >
          <Input placeholder={t('images.pullAliasPlaceholder')} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
