import {
  ArrowUpOutlined,
  DeleteOutlined,
  DownloadOutlined,
  FileOutlined,
  FolderAddOutlined,
  ReloadOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  App,
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Spin,
  Table,
  Upload,
  type TableProps,
} from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { describeError } from '@/lib/errors';
import { formatBytes } from '@/lib/format';
import type { LxdInstanceStatus } from '@/shared/types/instance';

import {
  buildInstanceFileUrl,
  createInstanceDirectory,
  deleteInstanceFile,
  getInstancePathType,
  listInstanceDirectory,
  readInstanceFile,
  uploadInstanceFile,
} from '../api';

interface InstanceFilesPanelProps {
  project: string;
  instanceName: string;
  status: LxdInstanceStatus;
}

interface FilePreview {
  name: string;
  path: string;
}

function joinPath(dir: string, name: string): string {
  return dir === '/' ? `/${name}` : `${dir.replace(/\/+$/, '')}/${name}`;
}

function parentPath(path: string): string {
  const index = path.lastIndexOf('/');
  return index <= 0 ? '/' : path.slice(0, index);
}

function pathSegments(path: string): Array<{ label: string; path: string }> {
  if (path === '/') {
    return [];
  }
  const segments: Array<{ label: string; path: string }> = [];
  let current = '';
  for (const part of path.split('/').filter(Boolean)) {
    current += `/${part}`;
    segments.push({ label: part, path: current });
  }
  return segments;
}

export function InstanceFilesPanel({ project, instanceName, status }: InstanceFilesPanelProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const running = status === 'Running';
  const [path, setPath] = useState('/');
  const [preview, setPreview] = useState<FilePreview | null>(null);
  const [mkdirOpen, setMkdirOpen] = useState(false);
  const [openingName, setOpeningName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingName, setDeletingName] = useState<string | null>(null);
  const [mkdirForm] = Form.useForm<{ name: string }>();

  const listQueryKey = ['incus', 'instances', 'files', project, instanceName, path] as const;
  const listQuery = useQuery({
    queryKey: listQueryKey,
    queryFn: () => listInstanceDirectory(project, instanceName, path),
    enabled: running,
    retry: false,
  });

  const previewQuery = useQuery({
    queryKey: ['incus', 'instances', 'file', project, instanceName, preview?.path ?? ''],
    queryFn: () => readInstanceFile(project, instanceName, preview?.path ?? ''),
    enabled: running && Boolean(preview),
    retry: false,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({
      queryKey: ['incus', 'instances', 'files', project, instanceName],
    });
  };

  const openEntry = async (name: string) => {
    const fullPath = joinPath(path, name);
    setOpeningName(name);
    try {
      const type = await getInstancePathType(project, instanceName, fullPath);
      if (type === 'directory') {
        setPath(fullPath);
      } else {
        setPreview({ name, path: fullPath });
      }
    } catch (error) {
      message.error(describeError(error, t, 'instances.filesOpenFailed'));
    } finally {
      setOpeningName(null);
    }
  };

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      await uploadInstanceFile(project, instanceName, joinPath(path, file.name), file);
      message.success(t('instances.filesUploadSuccess'));
      refresh();
    } catch (error) {
      message.error(describeError(error, t, 'instances.filesUploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (name: string) => {
    setDeletingName(name);
    try {
      await deleteInstanceFile(project, instanceName, joinPath(path, name));
      message.success(t('instances.filesDeleteSuccess'));
      refresh();
    } catch (error) {
      message.error(describeError(error, t, 'instances.filesDeleteFailed'));
    } finally {
      setDeletingName(null);
    }
  };

  const handleCreateDir = async () => {
    const values = await mkdirForm.validateFields();
    try {
      await createInstanceDirectory(project, instanceName, joinPath(path, values.name.trim()));
      message.success(t('instances.filesDirCreateSuccess'));
      mkdirForm.resetFields();
      setMkdirOpen(false);
      refresh();
    } catch (error) {
      message.error(describeError(error, t, 'instances.filesUploadFailed'));
    }
  };

  const columns: TableProps<{ name: string }>['columns'] = [
    {
      title: t('instances.filesName'),
      dataIndex: 'name',
      render: (_, record) => (
        <Button
          type="link"
          size="small"
          className="file-entry-button"
          icon={<FileOutlined />}
          loading={openingName === record.name}
          onClick={() => void openEntry(record.name)}
        >
          {record.name}
        </Button>
      ),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 140,
      render: (_, record) => (
        <Space size={4}>
          <Button
            size="small"
            type="text"
            icon={<DownloadOutlined />}
            aria-label={t('instances.filesDownload')}
            href={buildInstanceFileUrl(project, instanceName, joinPath(path, record.name))}
            download={record.name}
          />
          <Popconfirm
            title={t('instances.filesDeleteConfirmTitle')}
            description={t('instances.filesDeleteConfirmDesc', { name: record.name })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => void handleDelete(record.name)}
          >
            <Button
              size="small"
              type="text"
              danger
              icon={<DeleteOutlined />}
              loading={deletingName === record.name}
              aria-label={t('instances.filesDelete')}
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const entries = (listQuery.data ?? []).map((name) => ({ name }));
  const segments = pathSegments(path);
  const previewUrl = preview
    ? buildInstanceFileUrl(project, instanceName, preview.path)
    : undefined;

  return (
    <div className="detail-stack">
      {!running ? (
        <Alert type="warning" showIcon message={t('instances.filesNotRunning')} />
      ) : null}
      <Space wrap size={8}>
        <Button
          size="small"
          icon={<ArrowUpOutlined />}
          disabled={path === '/' || !running}
          onClick={() => setPath(parentPath(path))}
        >
          {t('instances.filesParent')}
        </Button>
        <Button
          size="small"
          icon={<ReloadOutlined />}
          disabled={!running}
          onClick={() => void listQuery.refetch()}
        >
          {t('common.refresh')}
        </Button>
        <Button
          size="small"
          icon={<FolderAddOutlined />}
          disabled={!running}
          onClick={() => setMkdirOpen(true)}
        >
          {t('instances.filesNewDir')}
        </Button>
        <Upload
          showUploadList={false}
          beforeUpload={(file) => {
            void handleUpload(file);
            return false;
          }}
          disabled={!running || uploading}
        >
          <Button size="small" icon={<UploadOutlined />} loading={uploading} disabled={!running}>
            {t('instances.filesUpload')}
          </Button>
        </Upload>
        <span className="file-path">
          <Button type="link" size="small" onClick={() => setPath('/')}>
            {t('instances.filesRoot')}
          </Button>
          {segments.map((segment) => (
            <span key={segment.path}>
              <span className="file-path-sep">/</span>
              <Button type="link" size="small" onClick={() => setPath(segment.path)}>
                {segment.label}
              </Button>
            </span>
          ))}
        </span>
      </Space>
      <QueryBoundary
        isLoading={running && listQuery.isLoading}
        isError={running && listQuery.isError}
        error={listQuery.error}
        onRetry={() => void listQuery.refetch()}
      >
        <Table<{ name: string }>
          rowKey="name"
          size="small"
          dataSource={entries}
          columns={columns}
          pagination={false}
          locale={{ emptyText: t('instances.filesEmpty') }}
        />
      </QueryBoundary>
      <Modal
        open={mkdirOpen}
        title={t('instances.filesNewDirTitle')}
        okText={t('common.create')}
        cancelText={t('common.cancel')}
        onOk={() => void handleCreateDir()}
        onCancel={() => {
          mkdirForm.resetFields();
          setMkdirOpen(false);
        }}
        destroyOnHidden
      >
        <Form form={mkdirForm} layout="vertical" requiredMark={false} className="modal-form">
          <Form.Item
            name="name"
            label={t('instances.filesDirName')}
            rules={[
              { required: true, message: t('instances.filesDirNameRequired') },
              { pattern: /^[^/\\]+$/, message: t('instances.nameInvalid') },
            ]}
            style={{ marginBottom: 0 }}
          >
            <Input placeholder={t('instances.filesDirNamePlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={Boolean(preview)}
        title={preview ? t('instances.filesPreviewTitle', { name: preview.name }) : ''}
        width={760}
        onCancel={() => setPreview(null)}
        footer={[
          <Button
            key="download"
            icon={<DownloadOutlined />}
            href={previewUrl}
            download={preview?.name}
          >
            {t('instances.filesDownload')}
          </Button>,
          <Button key="close" onClick={() => setPreview(null)}>
            {t('common.close')}
          </Button>,
        ]}
        destroyOnHidden
      >
        {previewQuery.isLoading ? (
          <div className="file-preview-loading">
            <Spin />
          </div>
        ) : previewQuery.isError ? (
          <Alert
            type="error"
            showIcon
            message={describeError(previewQuery.error, t, 'instances.filesOpenFailed')}
          />
        ) : previewQuery.data?.text !== null && previewQuery.data?.text !== undefined ? (
          <>
            <div className="file-preview-meta">{formatBytes(previewQuery.data.size)}</div>
            <pre className="file-preview">{previewQuery.data.text}</pre>
          </>
        ) : (
          <Alert
            type="info"
            showIcon
            message={t('instances.filesBinaryHint', {
              size: formatBytes(previewQuery.data?.size ?? 0),
            })}
          />
        )}
      </Modal>
    </div>
  );
}
