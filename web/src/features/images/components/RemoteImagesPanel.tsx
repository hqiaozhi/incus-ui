import {
  CloudDownloadOutlined,
  DownloadOutlined,
  ReloadOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import { useQueryClient } from '@tanstack/react-query';
import {
  App,
  Button,
  Card,
  Input,
  Popconfirm,
  Progress,
  Select,
  Table,
  Tag,
  Tooltip,
  type TableProps,
} from 'antd';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/ui/PageHeader';
import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useCancelOperation, useOperations } from '@/features/operations/queries';
import { useProjectContext } from '@/features/projects/projectContext';
import { useImageSettings } from '@/features/settings/queries';
import { describeError } from '@/lib/errors';
import { formatBytes } from '@/lib/format';

import {
  isImageDownloadOperation,
  loadTrackedDownloads,
  parseDownloadProgress,
  parseOperationId,
  rememberTrackedDownload,
  type TrackedImageDownloadMap,
} from '../downloadTracking';
import type { RemoteImage } from '../registries';
import { useRegistries, useRegistryImages, useStartPullImage } from '../queries';
import { DownloadTasksModal } from './DownloadTasksModal';

const DEFAULT_MAX_CONCURRENT_DOWNLOADS = 3;

const ARCH_OPTIONS = ['amd64', 'arm64', 'armhf', 'armv7', 's390x', 'riscv64', 'ppc64el'].map(
  (arch) => ({ value: arch, label: arch }),
);

const DOWNLOAD_POLL_INTERVAL_MS = 2000;

export function RemoteImagesPanel() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const { project } = useProjectContext();
  const registriesQuery = useRegistries();
  const imageSettingsQuery = useImageSettings();
  const startPullMutation = useStartPullImage(project);
  const cancelOperationMutation = useCancelOperation(project);
  const operationsQuery = useOperations(project, DOWNLOAD_POLL_INTERVAL_MS);
  const maxConcurrentDownloads =
    imageSettingsQuery.data?.max_concurrent_downloads ?? DEFAULT_MAX_CONCURRENT_DOWNLOADS;
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [arch, setArch] = useState<string | undefined>(undefined);
  const [imageType, setImageType] = useState<string | undefined>(undefined);
  const [downloadTasksOpen, setDownloadTasksOpen] = useState(false);
  const [startingProducts, setStartingProducts] = useState<string[]>([]);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [trackedDownloads, setTrackedDownloads] = useState<TrackedImageDownloadMap>(() =>
    loadTrackedDownloads(),
  );

  const registries = registriesQuery.data ?? [];
  const activeRegistry =
    registries.find((registry) => registry.name === selectedName) ?? registries[0] ?? null;
  const remoteQuery = useRegistryImages(activeRegistry?.name ?? null, {
    query,
    arch,
    type: imageType,
  });

  const runningDownloadOps = useMemo(
    () => (operationsQuery.data?.running ?? []).filter(isImageDownloadOperation),
    [operationsQuery.data],
  );
  const historyDownloadOps = useMemo(() => {
    const success = (operationsQuery.data?.success ?? []).filter(isImageDownloadOperation);
    const failure = (operationsQuery.data?.failure ?? []).filter(isImageDownloadOperation);
    return [...success, ...failure]
      .sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''))
      .slice(0, 10);
  }, [operationsQuery.data]);
  const runningDownloadKey = runningDownloadOps
    .map((operation) => operation.id)
    .sort()
    .join(',');
  const previousRunningKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!operationsQuery.data) {
      return;
    }
    const previousKey = previousRunningKeyRef.current;
    previousRunningKeyRef.current = runningDownloadKey;
    if (previousKey === null) {
      return;
    }
    const previousIds = previousKey ? previousKey.split(',') : [];
    const currentIds = new Set(runningDownloadOps.map((operation) => operation.id));
    const removedIds = previousIds.filter((id) => !currentIds.has(id));
    if (removedIds.length === 0) {
      return;
    }

    void queryClient.invalidateQueries({ queryKey: ['incus', 'images'] });
    const successIds = new Set((operationsQuery.data.success ?? []).map((operation) => operation.id));
    const failureMap = new Map(
      (operationsQuery.data.failure ?? []).map((operation) => [operation.id, operation]),
    );
    for (const id of removedIds) {
      const info = trackedDownloads[id];
      if (!info) {
        continue;
      }
      if (successIds.has(id)) {
        message.success(`${t('images.remoteDownloadSuccess')}: ${info.alias}`);
      } else {
        const failure = failureMap.get(id);
        if (failure) {
          message.error(
            `${t('images.remoteDownloadFailed')}: ${info.alias}${failure.err ? ` (${failure.err})` : ''}`,
          );
        }
      }
    }
  }, [
    message,
    operationsQuery.data,
    queryClient,
    runningDownloadKey,
    runningDownloadOps,
    t,
    trackedDownloads,
  ]);

  const handleDownload = async (image: RemoteImage) => {
    const registry = activeRegistry;
    const alias = image.aliases[0];
    if (!registry || !alias) {
      return;
    }
    if (runningDownloadOps.length + startingProducts.length >= maxConcurrentDownloads) {
      message.warning(t('images.downloadLimitReached', { max: maxConcurrentDownloads }));
      return;
    }
    setStartingProducts((prev) => (prev.includes(image.product) ? prev : [...prev, image.product]));
    try {
      const operationUrl = await startPullMutation.mutateAsync({
        server: registry.url,
        alias,
        imageType: image.image_type === 'virtual-machine' ? 'virtual-machine' : 'container',
      });
      const operationId = parseOperationId(operationUrl);
      if (operationId) {
        const next = rememberTrackedDownload(operationId, {
          project,
          product: image.product,
          alias,
          server: registry.url,
          startedAt: Date.now(),
        });
        setTrackedDownloads(next);
        message.info(t('images.downloadStarted', { alias }));
        await operationsQuery.refetch();
      } else {
        message.success(t('images.remoteDownloadSuccess'));
      }
    } catch (error) {
      message.error(describeError(error, t, 'images.remoteDownloadFailed'));
    } finally {
      setStartingProducts((prev) => prev.filter((product) => product !== image.product));
    }
  };

  const handleCancelDownload = (operationId: string) => {
    setCancellingId(operationId);
    cancelOperationMutation.mutate(operationId, {
      onSuccess: () => {
        message.success(t('images.downloadCancelSuccess'));
        void operationsQuery.refetch();
      },
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
      onSettled: () => setCancellingId(null),
    });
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
      width: 140,
      render: (_, record) => {
        const activeOperation = runningDownloadOps.find((operation) => {
          const info = trackedDownloads[operation.id];
          return info?.project === project && info.product === record.product;
        });
        const activeProgress = activeOperation
          ? parseDownloadProgress(activeOperation.metadata)
          : null;
        const downloading =
          startingProducts.includes(record.product) || Boolean(activeOperation);
        const label = downloading
          ? activeProgress?.percent != null
            ? t('images.remoteDownloadingPercent', { percent: activeProgress.percent })
            : t('images.remoteDownloading')
          : t('images.remoteDownload');
        return (
          <Button
            size="small"
            type="link"
            icon={<DownloadOutlined />}
            loading={downloading}
            disabled={downloading}
            onClick={() => void handleDownload(record)}
          >
            {label}
          </Button>
        );
      },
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
            <Button icon={<UnorderedListOutlined />} onClick={() => setDownloadTasksOpen(true)}>
              {t('images.downloadTasks')}
              {runningDownloadOps.length > 0 ? ` (${runningDownloadOps.length})` : ''}
            </Button>
          </>
        }
      />
      {runningDownloadOps.length > 0 ? (
        <Card className="apple-card download-panel">
          <div className="download-panel-head">
            <span className="download-panel-title">
              <CloudDownloadOutlined />
              {t('images.activeDownloadsLimit', {
                count: runningDownloadOps.length,
                max: maxConcurrentDownloads,
              })}
            </span>
          </div>
          <div className="download-list">
            {runningDownloadOps.map((operation) => {
              const info = trackedDownloads[operation.id];
              const tracked = info?.project === project ? info : undefined;
              const progress = parseDownloadProgress(operation.metadata);
              return (
                <div className="download-item" key={operation.id}>
                  <div className="download-item-head">
                    <span className="download-item-name mono">
                      {tracked?.alias ??
                        t('images.downloadTaskLabel', { id: operation.id.slice(0, 8) })}
                    </span>
                    <span className="download-item-detail">
                      {progress.detail ?? t('images.downloadPreparing')}
                    </span>
                    {operation.may_cancel ? (
                      <Popconfirm
                        title={t('images.downloadCancelConfirm')}
                        okText={t('common.confirm')}
                        cancelText={t('common.cancel')}
                        okButtonProps={{ danger: true }}
                        onConfirm={() => handleCancelDownload(operation.id)}
                      >
                        <Button
                          size="small"
                          type="link"
                          danger
                          loading={cancellingId === operation.id}
                        >
                          {t('images.downloadCancel')}
                        </Button>
                      </Popconfirm>
                    ) : null}
                  </div>
                  <Progress
                    percent={progress.percent ?? 0}
                    status="active"
                    showInfo={false}
                    size="small"
                  />
                </div>
              );
            })}
          </div>
        </Card>
      ) : null}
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
      <DownloadTasksModal
        open={downloadTasksOpen}
        onClose={() => setDownloadTasksOpen(false)}
        project={project}
        runningOperations={runningDownloadOps}
        historyOperations={historyDownloadOps}
        trackedDownloads={trackedDownloads}
        maxConcurrent={maxConcurrentDownloads}
        loading={operationsQuery.isFetching}
        cancellingId={cancellingId}
        onCancel={handleCancelDownload}
      />
    </>
  );
}
