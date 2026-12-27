import {
  ArrowUpOutlined,
  CodeOutlined,
  CustomerServiceOutlined,
  DatabaseOutlined,
  DeleteOutlined,
  DownloadOutlined,
  FileExcelOutlined,
  FileImageOutlined,
  FileMarkdownOutlined,
  FileOutlined,
  FilePdfOutlined,
  FilePptOutlined,
  FileTextOutlined,
  FileWordOutlined,
  FileZipOutlined,
  FolderAddOutlined,
  FolderFilled,
  LockOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  SettingOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { cpp } from '@codemirror/lang-cpp';
import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import { java } from '@codemirror/lang-java';
import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { php } from '@codemirror/lang-php';
import { python } from '@codemirror/lang-python';
import { rust } from '@codemirror/lang-rust';
import { sql } from '@codemirror/lang-sql';
import { xml } from '@codemirror/lang-xml';
import { yaml } from '@codemirror/lang-yaml';
import { StreamLanguage } from '@codemirror/language';
import { lua } from '@codemirror/legacy-modes/mode/lua';
import { ruby } from '@codemirror/legacy-modes/mode/ruby';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import type { Extension } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import CodeMirror from '@uiw/react-codemirror';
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
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/app/themeContext';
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
import type { InstanceFileContent } from '../api';

interface InstanceFilesPanelProps {
  project: string;
  instanceName: string;
  status: LxdInstanceStatus;
}

interface FilePreview {
  name: string;
  path: string;
}

interface DirectoryEntry {
  name: string;
  type: 'directory' | 'file';
}

interface FileVisual {
  icon: ReactNode;
  color: string;
}

const CODE_EXTENSIONS = new Set([
  '.sh',
  '.bash',
  '.zsh',
  '.fish',
  '.py',
  '.pyw',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.tsx',
  '.jsx',
  '.rs',
  '.go',
  '.c',
  '.h',
  '.cc',
  '.cpp',
  '.hpp',
  '.java',
  '.kt',
  '.kts',
  '.scala',
  '.rb',
  '.php',
  '.pl',
  '.pm',
  '.lua',
  '.sql',
  '.html',
  '.htm',
  '.css',
  '.scss',
  '.sass',
  '.less',
  '.vue',
  '.svelte',
  '.swift',
  '.dart',
  '.r',
  '.asm',
  '.s',
  '.bat',
  '.cmd',
  '.ps1',
  '.cmake',
  '.gradle',
  '.proto',
  '.graphql',
  '.gql',
]);

const SPECIAL_CODE_NAMES = new Set([
  'dockerfile',
  'containerfile',
  'makefile',
  'cmakelists.txt',
  '.bashrc',
  '.zshrc',
  '.profile',
  '.gitignore',
  '.gitattributes',
]);

const CONFIG_EXTENSIONS = new Set([
  '.conf',
  '.cfg',
  '.ini',
  '.yaml',
  '.yml',
  '.toml',
  '.json',
  '.jsonc',
  '.xml',
  '.properties',
  '.env',
  '.editorconfig',
  '.service',
  '.socket',
  '.timer',
  '.rules',
]);

const TEXT_EXTENSIONS = new Set([
  '.txt',
  '.log',
  '.rst',
  '.csv',
  '.tsv',
  '.nfo',
  '.readme',
  '.license',
]);

const IMAGE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.bmp',
  '.webp',
  '.svg',
  '.ico',
  '.tif',
  '.tiff',
  '.avif',
  '.heic',
  '.psd',
]);

const ARCHIVE_EXTENSIONS = new Set([
  '.zip',
  '.tar',
  '.gz',
  '.tgz',
  '.bz2',
  '.xz',
  '.7z',
  '.rar',
  '.zst',
  '.lz4',
  '.jar',
  '.war',
  '.deb',
  '.rpm',
  '.apk',
]);

const AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.wav',
  '.flac',
  '.ogg',
  '.aac',
  '.m4a',
  '.wma',
  '.opus',
  '.mid',
]);

const VIDEO_EXTENSIONS = new Set([
  '.mp4',
  '.mkv',
  '.avi',
  '.mov',
  '.webm',
  '.flv',
  '.wmv',
  '.m4v',
  '.mpg',
  '.mpeg',
  '.3gp',
]);

const BINARY_EXTENSIONS = new Set([
  '.bin',
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.o',
  '.a',
  '.lib',
  '.class',
  '.pyc',
  '.wasm',
  '.iso',
  '.img',
  '.qcow2',
  '.vhd',
  '.vhdx',
  '.vmdk',
  '.raw',
]);

function getFileVisual(name: string, type: DirectoryEntry['type']): FileVisual {
  if (type === 'directory') {
    return { icon: <FolderFilled />, color: '#f0a020' };
  }
  const lower = name.toLowerCase();
  const dotIndex = lower.lastIndexOf('.');
  const ext = dotIndex > 0 ? lower.slice(dotIndex) : '';

  if (ext === '.pdf') {
    return { icon: <FilePdfOutlined />, color: '#dc2626' };
  }
  if (['.doc', '.docx', '.rtf', '.odt', '.pages'].includes(ext)) {
    return { icon: <FileWordOutlined />, color: '#2563eb' };
  }
  if (['.xls', '.xlsx', '.ods', '.numbers'].includes(ext)) {
    return { icon: <FileExcelOutlined />, color: '#15803d' };
  }
  if (['.ppt', '.pptx', '.odp', '.key'].includes(ext)) {
    return { icon: <FilePptOutlined />, color: '#ea580c' };
  }
  if (IMAGE_EXTENSIONS.has(ext)) {
    return { icon: <FileImageOutlined />, color: '#16a34a' };
  }
  if (AUDIO_EXTENSIONS.has(ext)) {
    return { icon: <CustomerServiceOutlined />, color: '#db2777' };
  }
  if (VIDEO_EXTENSIONS.has(ext)) {
    return { icon: <PlayCircleOutlined />, color: '#9333ea' };
  }
  if (ARCHIVE_EXTENSIONS.has(ext)) {
    return { icon: <FileZipOutlined />, color: '#d97706' };
  }
  if (['.db', '.sqlite', '.sqlite3', '.mdb'].includes(ext)) {
    return { icon: <DatabaseOutlined />, color: '#0f766e' };
  }
  if (['.pem', '.key', '.crt', '.cer', '.lock'].includes(ext)) {
    return { icon: <LockOutlined />, color: '#b45309' };
  }
  if (['.md', '.markdown'].includes(ext)) {
    return { icon: <FileMarkdownOutlined />, color: '#0ea5e9' };
  }
  if (SPECIAL_CODE_NAMES.has(lower) || CODE_EXTENSIONS.has(ext)) {
    return { icon: <CodeOutlined />, color: '#7c3aed' };
  }
  if (CONFIG_EXTENSIONS.has(ext) || lower === '.env') {
    return { icon: <SettingOutlined />, color: '#64748b' };
  }
  if (TEXT_EXTENSIONS.has(ext)) {
    return { icon: <FileTextOutlined />, color: '#475569' };
  }
  if (BINARY_EXTENSIONS.has(ext)) {
    return { icon: <FileOutlined />, color: '#6b7280' };
  }
  return { icon: <FileOutlined />, color: '#6b7280' };
}

function getLanguageExtensions(name: string): Extension[] {
  const lower = name.toLowerCase();
  const dotIndex = lower.lastIndexOf('.');
  const ext = dotIndex > 0 ? lower.slice(dotIndex) : '';

  if (['dockerfile', 'containerfile', 'makefile'].includes(lower)) {
    return [StreamLanguage.define(shell)];
  }
  switch (ext) {
    case '.js':
    case '.mjs':
    case '.cjs':
    case '.jsx':
      return [javascript({ jsx: true })];
    case '.ts':
    case '.tsx':
      return [javascript({ jsx: ext === '.tsx', typescript: true })];
    case '.json':
    case '.jsonc':
      return [json()];
    case '.html':
    case '.htm':
    case '.vue':
    case '.svelte':
      return [html()];
    case '.css':
    case '.scss':
    case '.sass':
    case '.less':
      return [css()];
    case '.md':
    case '.markdown':
      return [markdown()];
    case '.sql':
      return [sql()];
    case '.py':
    case '.pyw':
      return [python()];
    case '.rs':
      return [rust()];
    case '.xml':
    case '.svg':
      return [xml()];
    case '.yaml':
    case '.yml':
      return [yaml()];
    case '.c':
    case '.h':
    case '.cc':
    case '.cpp':
    case '.cxx':
    case '.hpp':
      return [cpp()];
    case '.java':
    case '.kt':
    case '.kts':
    case '.scala':
      return [java()];
    case '.php':
      return [php()];
    case '.sh':
    case '.bash':
    case '.zsh':
    case '.fish':
      return [StreamLanguage.define(shell)];
    case '.rb':
      return [StreamLanguage.define(ruby)];
    case '.lua':
      return [StreamLanguage.define(lua)];
    default:
      return [];
  }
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

interface FilePreviewModalProps {
  project: string;
  instanceName: string;
  preview: FilePreview;
  onClose: () => void;
  onSaved: () => void;
}

function FilePreviewModal({
  project,
  instanceName,
  preview,
  onClose,
  onSaved,
}: FilePreviewModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { mode } = useTheme();
  const queryClient = useQueryClient();
  const queryKey = ['incus', 'instances', 'file', project, instanceName, preview.path] as const;
  const previewQuery = useQuery({
    queryKey,
    queryFn: () => readInstanceFile(project, instanceName, preview.path),
    retry: false,
  });
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const data = previewQuery.data;
  const originalText = data?.text ?? null;
  const editable = originalText !== null;
  const text = draft ?? originalText ?? '';
  const dirty = editable && draft !== null && draft !== originalText;
  const previewUrl = buildInstanceFileUrl(project, instanceName, preview.path);

  const handleSave = async () => {
    if (!editable) {
      return;
    }
    setSaving(true);
    try {
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      await uploadInstanceFile(project, instanceName, preview.path, blob);
      queryClient.setQueryData<InstanceFileContent>(queryKey, (old) =>
        old ? { ...old, text, size: blob.size, blob } : old,
      );
      setDraft(null);
      message.success(t('instances.filesSaveSuccess'));
      onSaved();
    } catch (error) {
      message.error(describeError(error, t, 'instances.filesSaveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const footer = [
    <Button key="download" icon={<DownloadOutlined />} href={previewUrl} download={preview.name}>
      {t('instances.filesDownload')}
    </Button>,
    editable ? (
      <Button
        key="save"
        type="primary"
        loading={saving}
        disabled={!dirty}
        onClick={() => void handleSave()}
      >
        {t('common.save')}
      </Button>
    ) : null,
    <Button key="close" onClick={onClose}>
      {t('common.close')}
    </Button>,
  ];

  return (
    <Modal
      open
      title={
        editable
          ? t('instances.filesEditTitle', { name: preview.name })
          : t('instances.filesPreviewTitle', { name: preview.name })
      }
      width="min(1080px, 92vw)"
      centered
      onCancel={onClose}
      footer={footer}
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
      ) : editable ? (
        <>
          <div className="file-preview-meta">{formatBytes(data?.size ?? 0)}</div>
          <div className="file-editor">
            <CodeMirror
              value={text}
              onChange={(value) => setDraft(value)}
              height="min(64vh, 680px)"
              theme={mode === 'dark' ? oneDark : 'light'}
              extensions={getLanguageExtensions(preview.name)}
              basicSetup={{
                lineNumbers: true,
                foldGutter: true,
                highlightActiveLine: true,
                highlightActiveLineGutter: true,
                highlightSelectionMatches: true,
                bracketMatching: true,
                closeBrackets: true,
                autocompletion: true,
              }}
            />
          </div>
        </>
      ) : (
        <>
          <div className="file-preview-meta">{formatBytes(data?.size ?? 0)}</div>
          <Alert
            type="info"
            showIcon
            message={t('instances.filesBinaryHint', {
              size: formatBytes(data?.size ?? 0),
            })}
          />
        </>
      )}
    </Modal>
  );
}

export function InstanceFilesPanel({ project, instanceName, status }: InstanceFilesPanelProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const running = status === 'Running';
  const [path, setPath] = useState('/');
  const [preview, setPreview] = useState<FilePreview | null>(null);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [mkdirOpen, setMkdirOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingName, setDeletingName] = useState<string | null>(null);
  const [mkdirForm] = Form.useForm<{ name: string }>();

  const listQueryKey = ['incus', 'instances', 'files', project, instanceName, path] as const;
  const listQuery = useQuery({
    queryKey: listQueryKey,
    queryFn: async (): Promise<DirectoryEntry[]> => {
      const names = await listInstanceDirectory(project, instanceName, path);
      const entries = await Promise.all(
        names.map(async (name): Promise<DirectoryEntry> => {
          try {
            const type = await getInstancePathType(project, instanceName, joinPath(path, name));
            return { name, type };
          } catch {
            return { name, type: 'file' };
          }
        }),
      );
      return entries.sort((a, b) => {
        if (a.type !== b.type) {
          return a.type === 'directory' ? -1 : 1;
        }
        const lowerA = a.name.toLowerCase();
        const lowerB = b.name.toLowerCase();
        if (lowerA !== lowerB) {
          return lowerA < lowerB ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });
    },
    enabled: running,
    retry: false,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({
      queryKey: ['incus', 'instances', 'files', project, instanceName],
    });
  };

  const navigateTo = (nextPath: string) => {
    setPath(nextPath);
    setSelectedName(null);
  };

  const openEntry = (entry: DirectoryEntry) => {
    const fullPath = joinPath(path, entry.name);
    if (entry.type === 'directory') {
      navigateTo(fullPath);
      return;
    }
    setPreview({ name: entry.name, path: fullPath });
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
      if (selectedName === name) {
        setSelectedName(null);
      }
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

  const columns: TableProps<DirectoryEntry>['columns'] = [
    {
      title: t('instances.filesName'),
      dataIndex: 'name',
      render: (_, record) => {
        const visual = getFileVisual(record.name, record.type);
        return (
          <span className="file-entry-name" title={t('instances.filesDoubleClickHint')}>
            <span className="file-type-icon" style={{ color: visual.color }}>
              {visual.icon}
            </span>
            <span>{record.name}</span>
          </span>
        );
      },
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 140,
      render: (_, record) => (
        <Space
          size={4}
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
        >
          {record.type === 'file' ? (
            <Button
              size="small"
              type="text"
              icon={<DownloadOutlined />}
              aria-label={t('instances.filesDownload')}
              href={buildInstanceFileUrl(project, instanceName, joinPath(path, record.name))}
              download={record.name}
            />
          ) : null}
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

  const entries = listQuery.data ?? [];
  const segments = pathSegments(path);

  return (
    <div className="detail-stack">
      {!running ? <Alert type="warning" showIcon message={t('instances.filesNotRunning')} /> : null}
      <Space wrap size={8}>
        <Button
          size="small"
          icon={<ArrowUpOutlined />}
          disabled={path === '/' || !running}
          onClick={() => navigateTo(parentPath(path))}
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
          <Button type="link" size="small" onClick={() => navigateTo('/')}>
            {t('instances.filesRoot')}
          </Button>
          {segments.map((segment) => (
            <span key={segment.path}>
              <span className="file-path-sep">/</span>
              <Button type="link" size="small" onClick={() => navigateTo(segment.path)}>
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
        <Table<DirectoryEntry>
          rowKey="name"
          className="file-table"
          size="small"
          dataSource={entries}
          columns={columns}
          pagination={false}
          locale={{ emptyText: t('instances.filesEmpty') }}
          rowClassName={(record) => (record.name === selectedName ? 'file-row-selected' : '')}
          onRow={(record) => ({
            onClick: () => setSelectedName(record.name),
            onDoubleClick: () => openEntry(record),
          })}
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
      {preview ? (
        <FilePreviewModal
          key={preview.path}
          project={project}
          instanceName={instanceName}
          preview={preview}
          onClose={() => setPreview(null)}
          onSaved={refresh}
        />
      ) : null}
    </div>
  );
}
