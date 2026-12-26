import { InboxOutlined } from '@ant-design/icons';
import {
  Alert,
  App,
  Form,
  Input,
  Modal,
  Progress,
  Radio,
  Switch,
  Upload,
  type UploadFile,
} from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';

import { useProjectContext } from '../../projects/projectContext';
import { useImportImage } from '../queries';

interface ImportImageModalProps {
  open: boolean;
  onClose: () => void;
}

interface ImportFormValues {
  mode: 'single' | 'split';
  alias?: string;
  public: boolean;
}

function toUploadFile(file: File): UploadFile {
  return { uid: `${file.name}-${file.size}`, name: file.name, status: 'done', size: file.size };
}

export function ImportImageModal({ open, onClose }: ImportImageModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<ImportFormValues>();
  const mode = Form.useWatch('mode', form) ?? 'single';
  const importMutation = useImportImage(project);
  const [singleFile, setSingleFile] = useState<File | null>(null);
  const [metadataFile, setMetadataFile] = useState<File | null>(null);
  const [rootfsFile, setRootfsFile] = useState<File | null>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const reset = () => {
    form.resetFields();
    setSingleFile(null);
    setMetadataFile(null);
    setRootfsFile(null);
    setPercent(null);
    setErrorText(null);
  };

  const close = () => {
    if (importMutation.isPending) {
      return;
    }
    reset();
    onClose();
  };

  const handleSubmit = async () => {
    const values = await form.validateFields();
    setErrorText(null);
    if (values.mode === 'single' && !singleFile) {
      setErrorText(t('images.importFileRequired'));
      return;
    }
    if (values.mode === 'split' && (!metadataFile || !rootfsFile)) {
      setErrorText(t('images.importMetadataRequired'));
      return;
    }
    setPercent(0);
    try {
      await importMutation.mutateAsync({
        input: {
          file: values.mode === 'single' ? singleFile : null,
          metadataFile: values.mode === 'split' ? metadataFile : null,
          rootfsFile: values.mode === 'split' ? rootfsFile : null,
          alias: values.alias,
          public: values.public,
        },
        onProgress: (loaded, total) => {
          if (total > 0) {
            setPercent(Math.min(99, Math.round((loaded / total) * 100)));
          }
        },
      });
      setPercent(100);
      message.success(t('images.importSuccess'));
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
      title={t('images.importTitle')}
      okText={t('images.importSubmit')}
      cancelText={t('common.cancel')}
      confirmLoading={importMutation.isPending}
      closable={!importMutation.isPending}
      maskClosable={!importMutation.isPending}
      onOk={() => void handleSubmit()}
      onCancel={close}
      width={560}
      destroyOnHidden
    >
      <Form<ImportFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
        initialValues={{ mode: 'single', public: false }}
      >
        <Form.Item name="mode" label={t('images.importMode')}>
          <Radio.Group
            optionType="button"
            buttonStyle="solid"
            onChange={() => {
              setErrorText(null);
              if (!importMutation.isPending) {
                setPercent(null);
              }
            }}
            options={[
              { value: 'single', label: t('images.importModeSingle') },
              { value: 'split', label: t('images.importModeSplit') },
            ]}
          />
        </Form.Item>
        {mode === 'single' ? (
          <Form.Item label={t('images.importFile')}>
            <Upload.Dragger
              maxCount={1}
              fileList={singleFile ? [toUploadFile(singleFile)] : []}
              beforeUpload={(file) => {
                setSingleFile(file);
                setErrorText(null);
                return false;
              }}
              onRemove={() => setSingleFile(null)}
            >
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">{t('images.importFileHint')}</p>
            </Upload.Dragger>
          </Form.Item>
        ) : (
          <>
            <Form.Item label={t('images.importMetadata')}>
              <Upload
                maxCount={1}
                fileList={metadataFile ? [toUploadFile(metadataFile)] : []}
                beforeUpload={(file) => {
                  setMetadataFile(file);
                  setErrorText(null);
                  return false;
                }}
                onRemove={() => setMetadataFile(null)}
              >
                <InboxOutlined /> {t('images.importMetadataHint')}
              </Upload>
            </Form.Item>
            <Form.Item label={t('images.importRootfs')}>
              <Upload
                maxCount={1}
                fileList={rootfsFile ? [toUploadFile(rootfsFile)] : []}
                beforeUpload={(file) => {
                  setRootfsFile(file);
                  setErrorText(null);
                  return false;
                }}
                onRemove={() => setRootfsFile(null)}
              >
                <InboxOutlined /> {t('images.importRootfsHint')}
              </Upload>
            </Form.Item>
          </>
        )}
        <Form.Item
          name="alias"
          label={t('images.importAlias')}
          style={{ marginBottom: 12 }}
        >
          <Input placeholder={t('images.importAliasPlaceholder')} />
        </Form.Item>
        <Form.Item
          name="public"
          label={t('images.importPublic')}
          valuePropName="checked"
          style={{ marginBottom: 12 }}
        >
          <Switch />
        </Form.Item>
        <div className="form-hint">{t('images.importHint')}</div>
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
            message={t('images.importFailed')}
            description={errorText}
          />
        ) : null}
      </Form>
    </Modal>
  );
}
