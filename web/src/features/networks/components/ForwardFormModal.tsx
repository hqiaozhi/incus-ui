import { MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button, Form, Input, Modal, Select, Space } from 'antd';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import type { LxdNetworkForward, LxdNetworkForwardPort } from '@/shared/types/network';

import { useCreateNetworkForward, useUpdateNetworkForward } from '../queries';

interface ForwardFormModalProps {
  open: boolean;
  network: string;
  forward: LxdNetworkForward | null;
  onClose: () => void;
}

interface ForwardFormValues {
  listenAddress: string;
  description?: string;
  ports: LxdNetworkForwardPort[];
}

const EMPTY_PORT: LxdNetworkForwardPort = {
  protocol: 'tcp',
  listen_port: '',
  target_address: '',
  target_port: '',
  description: '',
};

export function ForwardFormModal({ open, network, forward, onClose }: ForwardFormModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<ForwardFormValues>();
  const createMutation = useCreateNetworkForward(project, network);
  const updateMutation = useUpdateNetworkForward(project, network);
  const isEdit = Boolean(forward);

  useEffect(() => {
    if (!open) {
      return;
    }
    if (forward) {
      form.setFieldsValue({
        listenAddress: forward.listen_address,
        description: forward.description,
        ports: forward.ports?.length ? forward.ports : [EMPTY_PORT],
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ ports: [EMPTY_PORT] });
    }
  }, [open, forward, form]);

  const handleSubmit = async () => {
    const values = await form.validateFields();
    const ports = values.ports.map((port) => ({
      protocol: port.protocol,
      listen_port: port.listen_port.trim(),
      target_address: port.target_address.trim(),
      target_port: port.target_port?.trim() || undefined,
      description: port.description?.trim() ?? '',
    }));
    try {
      if (forward) {
        await updateMutation.mutateAsync({
          listenAddress: forward.listen_address,
          input: { description: values.description, ports },
        });
        message.success(t('networks.forwardUpdateSuccess'));
      } else {
        await createMutation.mutateAsync({
          listenAddress: values.listenAddress.trim(),
          description: values.description,
          ports,
        });
        message.success(t('networks.forwardCreateSuccess'));
      }
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={isEdit ? t('networks.forwardEditTitle') : t('networks.forwardCreateTitle')}
      width={760}
      okText={isEdit ? t('common.save') : t('common.create')}
      cancelText={t('common.cancel')}
      confirmLoading={createMutation.isPending || updateMutation.isPending}
      onOk={() => void handleSubmit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form<ForwardFormValues> form={form} layout="vertical" requiredMark={false}>
        <Form.Item
          name="listenAddress"
          label={t('networks.forwardListenAddress')}
          rules={[
            { required: true, message: t('networks.forwardListenAddressRequired') },
            {
              pattern: /^(\d{1,3}\.){3}\d{1,3}$/,
              message: t('networks.forwardListenAddressInvalid'),
            },
          ]}
        >
          <Input placeholder={t('networks.forwardListenAddressPlaceholder')} disabled={isEdit} />
        </Form.Item>
        <Form.Item name="description" label={t('common.description')}>
          <Input placeholder={t('networks.forwardDescriptionPlaceholder')} />
        </Form.Item>
        <Form.List name="ports">
          {(fields, { add, remove }) => (
            <>
              <div className="section-title">{t('networks.forwardPorts')}</div>
              {fields.map((field) => (
                <div key={field.key} className="forward-port-row">
                  <Form.Item
                    name={[field.name, 'protocol']}
                    style={{ marginBottom: 8 }}
                    initialValue="tcp"
                  >
                    <Select
                      style={{ width: 92 }}
                      options={[
                        { value: 'tcp', label: 'TCP' },
                        { value: 'udp', label: 'UDP' },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item
                    name={[field.name, 'listen_port']}
                    style={{ marginBottom: 8 }}
                    rules={[{ required: true, message: t('networks.forwardListenPortRequired') }]}
                  >
                    <Input
                      style={{ width: 120 }}
                      placeholder={t('networks.forwardListenPortPlaceholder')}
                    />
                  </Form.Item>
                  <Form.Item
                    name={[field.name, 'target_address']}
                    style={{ marginBottom: 8 }}
                    rules={[{ required: true, message: t('networks.forwardTargetRequired') }]}
                  >
                    <Input placeholder={t('networks.forwardTargetAddress')} />
                  </Form.Item>
                  <Form.Item name={[field.name, 'target_port']} style={{ marginBottom: 8 }}>
                    <Input style={{ width: 110 }} placeholder={t('networks.forwardTargetPort')} />
                  </Form.Item>
                  <Form.Item name={[field.name, 'description']} style={{ marginBottom: 8 }}>
                    <Input placeholder={t('common.description')} />
                  </Form.Item>
                  {fields.length > 1 ? (
                    <Button
                      type="text"
                      danger
                      aria-label={t('common.delete')}
                      icon={<MinusCircleOutlined />}
                      onClick={() => remove(field.name)}
                    />
                  ) : null}
                </div>
              ))}
              <Space>
                <Button
                  type="dashed"
                  icon={<PlusOutlined />}
                  onClick={() => add({ ...EMPTY_PORT })}
                >
                  {t('networks.forwardAddPort')}
                </Button>
              </Space>
            </>
          )}
        </Form.List>
      </Form>
    </Modal>
  );
}
