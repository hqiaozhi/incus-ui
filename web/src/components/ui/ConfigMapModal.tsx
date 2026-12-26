import { MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button, Form, Input, Modal } from 'antd';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

interface ConfigMapModalProps {
  open: boolean;
  title: string;
  config?: object;
  description?: string;
  showDescription?: boolean;
  saving?: boolean;
  onCancel: () => void;
  onSubmit: (values: { description?: string; config: Record<string, string> }) => Promise<void>;
}

interface ConfigMapFormValues {
  description?: string;
  entries?: Array<{ key?: string; value?: string }>;
}

export function ConfigMapModal({
  open,
  title,
  config,
  description,
  showDescription = false,
  saving,
  onCancel,
  onSubmit,
}: ConfigMapModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<ConfigMapFormValues>();

  useEffect(() => {
    if (open) {
      const entries = Object.entries((config ?? {}) as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, value]) => ({ key, value: String(value ?? '') }));
      form.setFieldsValue({ description: description ?? '', entries });
    } else {
      form.resetFields();
    }
  }, [open, config, description, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    const result: Record<string, string> = {};
    for (const entry of values.entries ?? []) {
      const key = entry.key?.trim();
      if (!key) {
        continue;
      }
      if (key in result) {
        message.error(t('common.configKeyDuplicate'));
        return;
      }
      result[key] = entry.value ?? '';
    }
    try {
      await onSubmit({
        description: showDescription ? (values.description ?? '').trim() : undefined,
        config: result,
      });
    } catch {
      // 由调用方负责展示错误信息
    }
  };

  return (
    <Modal
      open={open}
      title={title}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={saving}
      onOk={() => void handleOk()}
      onCancel={onCancel}
      width={640}
      destroyOnHidden
    >
      <Form<ConfigMapFormValues> form={form} layout="vertical" requiredMark={false}>
        {showDescription ? (
          <Form.Item name="description" label={t('common.description')}>
            <Input placeholder={t('common.description')} />
          </Form.Item>
        ) : null}
        <Form.List name="entries">
          {(fields, { add, remove }) => (
            <>
              {fields.map((field) => (
                <div key={field.key} className="config-map-row">
                  <Form.Item
                    name={[field.name, 'key']}
                    rules={[{ required: true, message: t('common.configKeyRequired') }]}
                  >
                    <Input placeholder={t('common.configKey')} />
                  </Form.Item>
                  <Form.Item name={[field.name, 'value']}>
                    <Input placeholder={t('common.configValue')} />
                  </Form.Item>
                  <Button
                    type="text"
                    danger
                    icon={<MinusCircleOutlined />}
                    aria-label={t('common.delete')}
                    onClick={() => remove(field.name)}
                  />
                </div>
              ))}
              <Button
                type="dashed"
                block
                icon={<PlusOutlined />}
                onClick={() => add({ key: '', value: '' })}
              >
                {t('common.addConfigEntry')}
              </Button>
            </>
          )}
        </Form.List>
      </Form>
    </Modal>
  );
}
