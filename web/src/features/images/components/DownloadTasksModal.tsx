import {
  Button,
  Empty,
  Modal,
  Popconfirm,
  Progress,
  Table,
  Tag,
  type TableProps,
} from 'antd';
import { useTranslation } from 'react-i18next';

import { formatDate } from '@/lib/format';
import type { LxdOperation } from '@/shared/types/operation';

import {
  parseDownloadProgress,
  type TrackedImageDownloadMap,
} from '../downloadTracking';

interface DownloadTasksModalProps {
  open: boolean;
  onClose: () => void;
  project: string;
  runningOperations: LxdOperation[];
  historyOperations: LxdOperation[];
  trackedDownloads: TrackedImageDownloadMap;
  maxConcurrent: number;
  loading: boolean;
  cancellingId: string | null;
  onCancel: (operationId: string) => void;
}

interface DownloadTaskRow {
  operation: LxdOperation;
  running: boolean;
}

export function DownloadTasksModal({
  open,
  onClose,
  project,
  runningOperations,
  historyOperations,
  trackedDownloads,
  maxConcurrent,
  loading,
  cancellingId,
  onCancel,
}: DownloadTasksModalProps) {
  const { t } = useTranslation();

  const labelOf = (operation: LxdOperation) => {
    const info = trackedDownloads[operation.id];
    const tracked = info?.project === project ? info : undefined;
    return tracked?.alias ?? t('images.downloadTaskLabel', { id: operation.id.slice(0, 8) });
  };

  const rows: DownloadTaskRow[] = [
    ...runningOperations.map((operation) => ({ operation, running: true })),
    ...historyOperations.map((operation) => ({ operation, running: false })),
  ];

  const columns: TableProps<DownloadTaskRow>['columns'] = [
    {
      title: t('images.remoteAlias'),
      key: 'alias',
      render: (_, row) => <span className="mono">{labelOf(row.operation)}</span>,
    },
    {
      title: t('images.status'),
      key: 'status',
      width: 100,
      render: (_, row) => {
        if (row.running) {
          return (
            <Tag variant="filled" color="processing">
              {t('images.downloadStatusRunning')}
            </Tag>
          );
        }
        const failed = row.operation.status === 'Failure';
        return (
          <Tag variant="filled" color={failed ? 'error' : 'success'}>
            {failed ? t('images.downloadStatusFailed') : t('images.downloadStatusSuccess')}
          </Tag>
        );
      },
    },
    {
      title: t('images.downloadProgress'),
      key: 'progress',
      width: 230,
      render: (_, row) => {
        if (!row.running) {
          return <span>—</span>;
        }
        const progress = parseDownloadProgress(row.operation.metadata);
        return (
          <div className="download-task-progress">
            <Progress
              percent={progress.percent ?? 0}
              status="active"
              showInfo={false}
              size="small"
            />
            <span className="download-task-detail">
              {progress.detail ?? t('images.downloadPreparing')}
            </span>
          </div>
        );
      },
    },
    {
      title: t('images.downloadCreatedAt'),
      key: 'created_at',
      width: 150,
      render: (_, row) => formatDate(row.operation.created_at),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 110,
      render: (_, row) => {
        if (!row.running || !row.operation.may_cancel) {
          return <span>—</span>;
        }
        return (
          <Popconfirm
            title={t('images.downloadCancelConfirm')}
            okText={t('common.confirm')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => onCancel(row.operation.id)}
          >
            <Button
              size="small"
              danger
              type="link"
              loading={cancellingId === row.operation.id}
            >
              {t('images.downloadCancel')}
            </Button>
          </Popconfirm>
        );
      },
    },
  ];

  return (
    <Modal
      open={open}
      title={t('images.downloadTasksTitle')}
      footer={null}
      width={860}
      onCancel={onClose}
      destroyOnHidden
    >
      <div className="form-hint download-tasks-meta">
        {t('images.downloadLimitInfo', {
          active: runningOperations.length,
          max: maxConcurrent,
        })}
      </div>
      {rows.length === 0 ? (
        <Empty description={t('images.downloadTasksEmpty')} />
      ) : (
        <Table<DownloadTaskRow>
          rowKey={(row) => row.operation.id}
          size="small"
          loading={loading}
          dataSource={rows}
          columns={columns}
          pagination={false}
          locale={{ emptyText: t('images.downloadTasksEmpty') }}
        />
      )}
    </Modal>
  );
}
