import {
  CloudDownloadOutlined,
  DownloadOutlined,
  EditOutlined,
  ImportOutlined,
  ReloadOutlined,
  TagsOutlined,
} from '@ant-design/icons';
import { App, Button, Card, Popconfirm, Space, Table, Tag, Tooltip, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import { formatBytes, formatDate } from '@/lib/format';
import type { LxdImage } from '@/shared/types/image';

import { buildImageExportUrl } from '../api';
import { useDeleteImage, useImages } from '../queries';
import { EditImageModal } from './EditImageModal';
import { ImageAliasesModal } from './ImageAliasesModal';
import { ImportImageModal } from './ImportImageModal';
import { PullImageModal } from './PullImageModal';

export function LocalImagesPanel() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const imagesQuery = useImages(project);
  const deleteMutation = useDeleteImage(project);
  const [pullOpen, setPullOpen] = useState(false);
  const [aliasesOpen, setAliasesOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editingImage, setEditingImage] = useState<LxdImage | null>(null);

  const handleDelete = (fingerprint: string) => {
    deleteMutation.mutate(fingerprint, {
      onSuccess: () => message.success(t('images.deleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const columns: TableProps<LxdImage>['columns'] = [
    {
      title: t('images.aliases'),
      key: 'aliases',
      render: (_, record) => {
        const names = record.aliases?.map((alias) => alias.name).join(', ');
        const label = names || record.properties?.description || record.properties?.os || '—';
        return (
          <Tooltip title={names}>
            <span>{label}</span>
          </Tooltip>
        );
      },
    },
    {
      title: t('images.fingerprint'),
      dataIndex: 'fingerprint',
      width: 140,
      render: (fingerprint: string) => (
        <Tooltip title={fingerprint}>
          <span className="fingerprint" style={{ whiteSpace: 'nowrap', wordBreak: 'normal' }}>
            {fingerprint.slice(0, 12)}
          </span>
        </Tooltip>
      ),
    },
    {
      title: t('images.type'),
      dataIndex: 'type',
      width: 110,
      render: (type: string) => (
        <Tag variant="filled">
          {type === 'virtual-machine' ? t('instances.typeVm') : t('instances.typeContainer')}
        </Tag>
      ),
    },
    { title: t('images.architecture'), dataIndex: 'architecture', width: 120 },
    {
      title: t('images.size'),
      dataIndex: 'size',
      width: 110,
      render: (size: number) => formatBytes(size),
    },
    {
      title: t('common.created'),
      dataIndex: 'uploaded_at',
      width: 150,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('images.public'),
      dataIndex: 'public',
      width: 90,
      render: (isPublic: boolean) => (
        <Tag variant="filled" color={isPublic ? 'green' : 'default'}>
          {isPublic ? t('images.public') : t('images.private')}
        </Tag>
      ),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 200,
      render: (_, record) => (
        <Space size={4}>
          <Button
            size="small"
            type="link"
            icon={<EditOutlined />}
            onClick={() => setEditingImage(record)}
          >
            {t('common.edit')}
          </Button>
          <Button
            size="small"
            type="link"
            icon={<DownloadOutlined />}
            href={buildImageExportUrl(project, record.fingerprint)}
            download={`${record.aliases?.[0]?.name ?? record.fingerprint.slice(0, 12)}.tar.gz`}
          >
            {t('images.export')}
          </Button>
          <Popconfirm
            title={t('images.deleteConfirmTitle')}
            description={t('images.deleteConfirmDesc', {
              name: record.aliases?.[0]?.name ?? record.fingerprint.slice(0, 12),
            })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record.fingerprint)}
          >
            <Button size="small" danger type="link">
              {t('images.delete')}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t('images.tabLocal')}
        subtitle={t('images.localSubtitle')}
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={() => void imagesQuery.refetch()}>
              {t('common.refresh')}
            </Button>
            <Button icon={<TagsOutlined />} onClick={() => setAliasesOpen(true)}>
              {t('images.aliasesManage')}
            </Button>
            <Button icon={<CloudDownloadOutlined />} onClick={() => setPullOpen(true)}>
              {t('images.pullManual')}
            </Button>
            <Button type="primary" icon={<ImportOutlined />} onClick={() => setImportOpen(true)}>
              {t('images.importImage')}
            </Button>
          </>
        }
      />
      <Card className="apple-card table-card">
        <QueryBoundary
          isLoading={imagesQuery.isLoading}
          isError={imagesQuery.isError}
          error={imagesQuery.error}
          onRetry={() => void imagesQuery.refetch()}
        >
          <Table<LxdImage>
            rowKey="fingerprint"
            dataSource={imagesQuery.data ?? []}
            columns={columns}
            pagination={false}
            locale={{ emptyText: t('images.empty') }}
          />
        </QueryBoundary>
      </Card>
      <PullImageModal open={pullOpen} onClose={() => setPullOpen(false)} />
      <ImageAliasesModal open={aliasesOpen} onClose={() => setAliasesOpen(false)} />
      <ImportImageModal open={importOpen} onClose={() => setImportOpen(false)} />
      <EditImageModal
        open={Boolean(editingImage)}
        image={editingImage}
        onClose={() => setEditingImage(null)}
      />
    </>
  );
}
