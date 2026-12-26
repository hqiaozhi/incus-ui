import { InboxOutlined } from '@ant-design/icons';
import { useQueryClient } from '@tanstack/react-query';
import { App, Form, Input, Modal, Progress, Upload } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';

import { importInstanceBackup } from '../api';

interface ImportBackupModalProps {
  open: boolean;
  project: string;
  onClose: () => void;
}

interface ImportFormValues {
  name?: string;
  pool?: string;
}

export function ImportBackupModal({ open, project, onClose }: ImportBackupModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [form] = Form.useForm<ImportFormValues>();
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleClose = () => {
    form.resetFields();
    setFile(null);
    setUploading(false);
    setProgress(0);
    onClose();
  };

  const handleSubmit = async () => {
    if (!file) {
      message.warning(t('instances.importBackupFileRequired'));
      return;
    }
    const values = await form.validateFields();
    setUploading(true);
    setProgress(0);
    try {
      await importInstanceBackup(
        project,
        { file, name: values.name?.trim() || undefined, pool: values.pool?.trim() || undefined },
        (loaded, total) => setProgress(total > 0 ? Math.round((loaded / total) * 100) : 0),
      );
      message.success(t('instances.importBackupSuccess'));
      void queryClient.invalidateQueries({ queryKey: ['incus', 'instances'] });
      handleClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal
      open={open}
      title={t('instances.importBackupTitle')}
      okText={t('instances.importBackup')}
      cancelText={t('common.cancel')}
      confirmLoading={uploading}
      onOk={() => void handleSubmit()}
      onCancel={handleClose}
      destroyOnHidden
    >
      <Form<ImportFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
      >
        <Form.Item label={t('instances.importBackupFile')} required>
          <Upload.Dragger
            maxCount={1}
            accept=".gz,.tar,.tgz,.tar.gz"
            beforeUpload={(selected) => {
              setFile(selected);
              return false;
            }}
            onRemove={() => {
              setFile(null);
              return true;
            }}
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined />
            </p>
            <p className="ant-upload-text">{t('instances.importBackupDropHint')}</p>
            <p className="ant-upload-hint">
              {file ? file.name : t('instances.importBackupFileHint')}
            </p>
          </Upload.Dragger>
        </Form.Item>
        {uploading ? (
          <Progress percent={progress} size="small" style={{ marginBottom: 16 }} />
        ) : null}
        <Form.Item name="name" label={t('instances.importBackupName')}>
          <Input placeholder={t('instances.importBackupNamePlaceholder')} allowClear />
        </Form.Item>
        <Form.Item name="pool" label={t('instances.importBackupPool')} style={{ marginBottom: 0 }}>
          <Input placeholder={t('instances.importBackupPoolPlaceholder')} allowClear />
        </Form.Item>
      </Form>
    </Modal>
  );
}
