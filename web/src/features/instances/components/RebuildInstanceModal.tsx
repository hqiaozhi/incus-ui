import { Alert, App, Form, Modal, Select } from 'antd';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useImages } from '@/features/images/queries';
import { describeError } from '@/lib/errors';
import { shortFingerprint } from '@/lib/format';
import type { LxdInstanceStatus } from '@/shared/types/instance';

import { useRebuildInstance } from '../queries';

interface RebuildInstanceModalProps {
  open: boolean;
  project: string;
  instanceName: string;
  status: LxdInstanceStatus;
  onClose: () => void;
}

interface RebuildFormValues {
  fingerprint: string;
}

export function RebuildInstanceModal({
  open,
  project,
  instanceName,
  status,
  onClose,
}: RebuildInstanceModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<RebuildFormValues>();
  const imagesQuery = useImages(project);
  const rebuildMutation = useRebuildInstance(project, instanceName);

  useEffect(() => {
    if (!open) {
      form.resetFields();
    }
  }, [open, form]);

  const handleSubmit = async () => {
    const values = await form.validateFields();
    try {
      await rebuildMutation.mutateAsync({ fingerprint: values.fingerprint });
      message.success(t('instances.rebuildSuccess'));
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'instances.actionFailed'));
    }
  };

  const options = (imagesQuery.data ?? []).map((image) => {
    const alias = image.aliases?.[0]?.name;
    const description = image.properties?.description;
    return {
      value: image.fingerprint,
      label: alias || description || shortFingerprint(image.fingerprint),
    };
  });

  return (
    <Modal
      open={open}
      title={t('instances.rebuildTitle')}
      okText={t('instances.rebuildConfirm')}
      cancelText={t('common.cancel')}
      confirmLoading={rebuildMutation.isPending}
      okButtonProps={{ danger: true }}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Alert
        type="warning"
        showIcon
        message={t('instances.rebuildWarning')}
        style={{ marginBottom: 16 }}
      />
      {status !== 'Stopped' ? (
        <Alert
          type="info"
          showIcon
          message={t('instances.rebuildNeedStopped')}
          style={{ marginBottom: 16 }}
        />
      ) : null}
      <Form<RebuildFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
      >
        <Form.Item
          name="fingerprint"
          label={t('instances.rebuildImage')}
          rules={[{ required: true, message: t('instances.rebuildImageRequired') }]}
          style={{ marginBottom: 0 }}
        >
          <Select
            showSearch
            optionFilterProp="label"
            loading={imagesQuery.isLoading}
            placeholder={t('instances.rebuildImagePlaceholder')}
            options={options}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
