import { DownloadOutlined, ReloadOutlined, SettingOutlined } from '@ant-design/icons';
import { App, Button, Card, Input, Select, Table, Tag, Tooltip, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import { formatBytes } from '@/lib/format';

import type { RemoteImage } from '../registries';
import { usePullImage, useRegistries, useRegistryImages } from '../queries';
import { ImageRegistriesModal } from './ImageRegistriesModal';

const ARCH_OPTIONS = ['amd64', 'arm64', 'armhf', 'armv7', 's390x', 'riscv64', 'ppc64el'].map(
  (arch) => ({ value: arch, label: arch }),
);

export function RemoteImagesPanel() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const registriesQuery = useRegistries();
  const pullMutation = usePullImage(project);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [arch, setArch] = useState<string | undefined>(undefined);
  const [imageType, setImageType] = useState<string | undefined>(undefined);
  const [registriesOpen, setRegistriesOpen] = useState(false);
  const [pullingProduct, setPullingProduct] = useState<string | null>(null);

  const registries = registriesQuery.data ?? [];
  const activeRegistry =
    registries.find((registry) => registry.name === selectedName) ?? registries[0] ?? null;
  const remoteQuery = useRegistryImages(activeRegistry?.name ?? null, {
    query,
    arch,
    type: imageType,
  });

  const handleDownload = async (image: RemoteImage) => {
    const registry = activeRegistry;
    const alias = image.aliases[0];
    if (!registry || !alias) {
      return;
    }
    setPullingProduct(image.product);
    try {
      await pullMutation.mutateAsync({
        server: registry.url,
        alias,
        imageType: image.image_type === 'virtual-machine' ? 'virtual-machine' : 'container',
      });
      message.success(t('images.remoteDownloadSuccess'));
    } catch (error) {
      message.error(describeError(error, t, 'images.remoteDownloadFailed'));
    } finally {
      setPullingProduct(null);
    }
  };

  const typeTag = (imageTypeValue: string) => {
    if (imageTypeValue === 'virtual-machine') {
      return (
        <Tag variant="filled" color="blue">
          {t('instances.typeVm')}
        </Tag>
      );
    }
    if (imageTypeValue === 'both') {
      return (
        <Tag variant="filled" color="purple">
          {t('images.remoteTypeBoth')}
        </Tag>
      );
    }
    return <Tag variant="filled">{t('instances.typeContainer')}</Tag>;
  };

  const columns: TableProps<RemoteImage>['columns'] = [
    {
      title: t('images.remoteAlias'),
      key: 'aliases',
      render: (_, record) => (
        <Tooltip title={record.aliases.join(', ')}>
          <span className="mono">{record.aliases[0]}</span>
        </Tooltip>
      ),
    },
    { title: t('images.description'), dataIndex: 'description' },
    {
      title: t('images.type'),
      dataIndex: 'image_type',
      width: 120,
      render: (value: string) => typeTag(value),
    },
    { title: t('images.architecture'), dataIndex: 'architecture', width: 110 },
    {
      title: t('images.size'),
      dataIndex: 'size',
      width: 100,
      render: (value: number | null) => formatBytes(value),
    },
    {
      title: t('images.remoteVersion'),
      dataIndex: 'version',
      width: 150,
      render: (value: string | null) => value ?? '—',
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 110,
      render: (_, record) => (
        <Button
          size="small"
          type="link"
          icon={<DownloadOutlined />}
          loading={pullingProduct === record.product}
          disabled={Boolean(pullingProduct) && pullingProduct !== record.product}
          onClick={() => void handleDownload(record)}
        >
          {pullingProduct === record.product
            ? t('images.remoteDownloading')
            : t('images.remoteDownload')}
        </Button>
      ),
    },
  ];

  const result = remoteQuery.data;
  const resultText = result
    ? result.total > result.items.length
      ? t('images.registryResultsTruncated', {
          total: result.total,
          shown: result.items.length,
        })
      : t('images.registryResults', { total: result.total })
    : null;

  return (
    <>
      <PageHeader
        title={t('images.tabRemote')}
        subtitle={t('images.remoteSubtitle')}
        extra={
          <>
            <Button
              icon={<ReloadOutlined />}
              loading={remoteQuery.isFetching}
              onClick={() => void remoteQuery.refetch()}
            >
              {t('common.refresh')}
            </Button>
            <Button icon={<SettingOutlined />} onClick={() => setRegistriesOpen(true)}>
              {t('images.registryManage')}
            </Button>
          </>
        }
      />
      <QueryBoundary
        isLoading={registriesQuery.isLoading}
        isError={registriesQuery.isError}
        error={registriesQuery.error}
        onRetry={() => void registriesQuery.refetch()}
      >
        <div className="filter-bar">
          <Select
            className="registry-select"
            value={activeRegistry?.name}
            placeholder={t('images.registrySelect')}
            onChange={(value: string) => setSelectedName(value)}
            options={registries.map((registry) => ({
              value: registry.name,
              label: registry.builtin
                ? `${registry.name} (${t('images.registryBuiltin')})`
                : registry.name,
            }))}
          />
          <Input.Search
            allowClear
            value={searchInput}
            placeholder={t('images.registrySearchPlaceholder')}
            className="registry-search"
            onChange={(event) => {
              const value = event.target.value;
              setSearchInput(value);
              if (!value) {
                setQuery('');
              }
            }}
            onSearch={(value) => setQuery(value.trim())}
          />
          <Select
            allowClear
            className="registry-filter"
            value={arch}
            placeholder={t('images.registryAllArch')}
            options={ARCH_OPTIONS}
            onChange={(value?: string) => setArch(value)}
          />
          <Select
            allowClear
            className="registry-filter"
            value={imageType}
            placeholder={t('images.registryAllTypes')}
            options={[
              { value: 'container', label: t('instances.typeContainer') },
              { value: 'virtual-machine', label: t('instances.typeVm') },
            ]}
            onChange={(value?: string) => setImageType(value)}
          />
        </div>
        <Card className="apple-card table-card">
          {resultText ? <div className="panel-meta">{resultText}</div> : null}
          <QueryBoundary
            isLoading={remoteQuery.isLoading}
            isError={remoteQuery.isError}
            error={remoteQuery.error}
            onRetry={() => void remoteQuery.refetch()}
          >
            <Table<RemoteImage>
              rowKey="product"
              dataSource={result?.items ?? []}
              columns={columns}
              pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }}
              locale={{ emptyText: t('images.remoteEmpty') }}
              scroll={{ x: 900 }}
            />
          </QueryBoundary>
        </Card>
      </QueryBoundary>
      <ImageRegistriesModal open={registriesOpen} onClose={() => setRegistriesOpen(false)} />
    </>
  );
}
