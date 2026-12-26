import { App, Button, Card, Form, InputNumber } from 'antd';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { ImageRegistriesPanel } from '@/features/images/components/ImageRegistriesPanel';
import {
  useImageSettings,
  useUpdateImageSettings,
} from '@/features/settings/queries';
import { describeError } from '@/lib/errors';

interface ImageSettingsFormValues {
  max_concurrent_downloads: number;
}

export function ImageSettingsPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [form] = Form.useForm<ImageSettingsFormValues>();
  const settingsQuery = useImageSettings();
  const updateMutation = useUpdateImageSettings();
  const settings = settingsQuery.data;

  useEffect(() => {
    if (settings) {
      form.setFieldsValue({ max_concurrent_downloads: settings.max_concurrent_downloads });
    }
  }, [form, settings]);

  const handleSave = async () => {
    const values = await form.validateFields();
    try {
      await updateMutation.mutateAsync(values);
      message.success(t('settings.imageSettingsSaved'));
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  return (
    <>
      <PageHeader title={t('settings.imageTitle')} subtitle={t('settings.imageSubtitle')} />
      <div className="detail-stack">
        <Card className="apple-card" title={t('settings.downloadConcurrency')}>
          <QueryBoundary
            isLoading={settingsQuery.isLoading}
            isError={settingsQuery.isError}
            error={settingsQuery.error}
            onRetry={() => void settingsQuery.refetch()}
          >
            <Form<ImageSettingsFormValues>
              form={form}
              layout="horizontal"
              labelCol={{ flex: '160px' }}
              wrapperCol={{ flex: 1 }}
              initialValues={{
                max_concurrent_downloads: settings?.max_concurrent_downloads ?? 3,
              }}
              onFinish={() => void handleSave()}
            >
              <Form.Item
                name="max_concurrent_downloads"
                label={t('settings.downloadConcurrency')}
                extra={t('settings.downloadConcurrencyHint')}
                rules={[
                  { required: true, message: t('settings.downloadConcurrencyInvalid') },
                  {
                    type: 'number',
                    min: 1,
                    max: 10,
                    message: t('settings.downloadConcurrencyInvalid'),
                  },
                ]}
              >
                <InputNumber min={1} max={10} precision={0} style={{ width: 160 }} />
              </Form.Item>
              <Form.Item label={null}>
                <Button type="primary" htmlType="submit" loading={updateMutation.isPending}>
                  {t('settings.saveImageSettings')}
                </Button>
              </Form.Item>
            </Form>
          </QueryBoundary>
        </Card>
        <Card className="apple-card" title={t('images.registryTitle')}>
          <ImageRegistriesPanel />
        </Card>
      </div>
    </>
  );
}
