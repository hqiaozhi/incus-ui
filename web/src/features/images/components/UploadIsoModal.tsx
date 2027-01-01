import { InboxOutlined } from '@ant-design/icons';
import { Alert, App, Form, Input, Modal, Progress, Select, Upload, type UploadFile } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useStoragePools } from '@/features/storage/queries';
import { describeError } from '@/lib/errors';

import { useProjectContext } from '../../projects/projectContext';
import { useUploadIso } from '../queries';

interface UploadIsoModalProps {
  open: boolean;
  onClose: () => void;
}

interface IsoFormValues {
  pool: string;
  name: string;
}

function toUploadFile(file: File): UploadFile {
  return { uid: `${file.name}-${file.size}`, name: file.name, status: 'done', size: file.size };
}

function stripExtension(filename: string): string {
  const lower = filename.toLowerCase();
  const stripped = lower.endsWith('.iso') ? filename.slice(0, -4) : filename;
  return stripped.replace(/[^A-Za-z0-9._-]/g, '-');
}

export function UploadIsoModal({ open, onClose }: UploadIsoModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<IsoFormValues>();
  const poolsQuery = useStoragePools(project);
  const uploadMutation = useUploadIso(project);
  const [file, setFile] = useState<File | null>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const reset = () => {
    form.resetFields();
    setFile(null);
    setPercent(null);
    setErrorText(null);
  };

  const close = () => {
    if (uploadMutation.isPending) {
      return;
    }
    reset();
    onClose();
  };

  const handleSubmit = async () => {
    const values = await form.validateFields();
    setErrorText(null);
    if (!file) {
      setErrorText(t('images.isoFileRequired'));
      return;
    }
    const name = values.name.trim();
    setPercent(0);
    try {
      await uploadMutation.mutateAsync({
        input: { pool: values.pool, name, file },
        onProgress: (loaded, total) => {
          if (total > 0) {
            setPercent(Math.min(99, Math.round((loaded / total) * 100)));
          }
        },
      });
      setPercent(100);
      message.success(t('images.isoUploadSuccess'));
      reset();
      onClose();
    } catch (error) {
      setPercent(null);
      setErrorText(describeError(error, t, 'common.operationFailed'));
    }
  };

  return (
    <Modal
      open={open}
      title={t('images.isoTitle')}
      okText={t('images.uploadIso')}
      cancelText={t('common.cancel')}
      confirmLoading={uploadMutation.isPending}
      closable={!uploadMutation.isPending}
      mask={{ closable: !uploadMutation.isPending }}
      onOk={() => void handleSubmit()}
      onCancel={close}
      width={520}
      destroyOnHidden
    >
      <Form<IsoFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
      >
        <Form.Item label={t('images.isoFile')}>
          <Upload.Dragger
            maxCount={1}
            accept=".iso"
            fileList={file ? [toUploadFile(file)] : []}
            beforeUpload={(selected) => {
              setFile(selected);
              setErrorText(null);
              const currentName = form.getFieldValue('name') as string | undefined;
              if (!currentName?.trim()) {
                form.setFieldValue('name', stripExtension(selected.name));
              }
              return false;
            }}
            onRemove={() => setFile(null)}
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined />
            </p>
            <p className="ant-upload-text">{t('images.isoFileHint')}</p>
          </Upload.Dragger>
        </Form.Item>
        <QueryBoundary
          isLoading={poolsQuery.isLoading}
          isError={poolsQuery.isError}
          error={poolsQuery.error}
          onRetry={() => void poolsQuery.refetch()}
        >
          <Form.Item
            name="pool"
            label={t('images.isoPool')}
            rules={[{ required: true, message: t('images.isoPoolRequired') }]}
          >
            <Select
              placeholder={t('images.isoPoolPlaceholder')}
              options={(poolsQuery.data ?? []).map((pool) => ({
                value: pool.name,
                label: `${pool.name} (${pool.driver})`,
              }))}
            />
          </Form.Item>
        </QueryBoundary>
        <Form.Item
          name="name"
          label={t('images.isoName')}
          rules={[
            { required: true, message: t('images.isoNameRequired') },
            { pattern: /^[A-Za-z0-9._-]+$/, message: t('images.isoNameInvalid') },
          ]}
          style={{ marginBottom: 12 }}
        >
          <Input placeholder={t('images.isoNamePlaceholder')} />
        </Form.Item>
        <div className="form-hint">{t('images.isoHint')}</div>
        {percent !== null ? (
          <div className="upload-progress">
            <span>{t('images.importProgress')}</span>
            <Progress percent={percent} status={percent >= 100 ? 'success' : 'active'} />
          </div>
        ) : null}
        {errorText ? (
          <Alert
            type="error"
            showIcon
            className="upload-alert"
            title={t('images.isoUploadFailed')}
            description={errorText}
          />
        ) : null}
      </Form>
    </Modal>
  );
}
