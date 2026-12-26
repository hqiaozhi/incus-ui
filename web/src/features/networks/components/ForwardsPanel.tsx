import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { App, Button, Popconfirm, Table, type TableProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { QueryBoundary } from '@/components/ui/QueryBoundary';
import { useProjectContext } from '@/features/projects/projectContext';
import { describeError } from '@/lib/errors';
import type { LxdNetworkForward } from '@/shared/types/network';

import { useDeleteNetworkForward, useNetworkForwards } from '../queries';
import { ForwardFormModal } from './ForwardFormModal';

function formatPorts(forward: LxdNetworkForward): string[] {
  return (forward.ports ?? []).map((port) => {
    const target = port.target_port
      ? `${port.target_address}:${port.target_port}`
      : port.target_address;
    return `${port.protocol} ${port.listen_port} → ${target}`;
  });
}

export function ForwardsPanel({ network }: { network: string }) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const forwardsQuery = useNetworkForwards(project, network);
  const deleteMutation = useDeleteNetworkForward(project, network);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LxdNetworkForward | null>(null);

  const handleDelete = (listenAddress: string) => {
    deleteMutation.mutate(listenAddress, {
      onSuccess: () => message.success(t('networks.forwardDeleteSuccess')),
      onError: (error) => message.error(describeError(error, t, 'common.operationFailed')),
    });
  };

  const columns: TableProps<LxdNetworkForward>['columns'] = [
    {
      title: t('networks.forwardListenAddress'),
      dataIndex: 'listen_address',
      width: 170,
      render: (value: string) => <span className="mono">{value}</span>,
    },
    {
      title: t('common.description'),
      dataIndex: 'description',
      render: (value?: string) => value || '—',
    },
    {
      title: t('networks.forwardPorts'),
      key: 'ports',
      render: (_, record) => (
        <div className="address-list">
          {formatPorts(record).map((line) => (
            <span key={line} className="mono">
              {line}
            </span>
          ))}
        </div>
      ),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 130,
      render: (_, record) => (
        <div className="inline-actions">
          <Button
            size="small"
            type="link"
            onClick={() => {
              setEditing(record);
              setModalOpen(true);
            }}
          >
            {t('common.edit')}
          </Button>
          <Popconfirm
            title={t('networks.forwardDeleteConfirmTitle')}
            description={t('networks.forwardDeleteConfirmDesc', {
              address: record.listen_address,
            })}
            okText={t('common.delete')}
            cancelText={t('common.cancel')}
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(record.listen_address)}
          >
            <Button size="small" danger type="link">
              {t('common.delete')}
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="filter-bar">
        <div className="filter-spacer" />
        <Button icon={<ReloadOutlined />} onClick={() => void forwardsQuery.refetch()}>
          {t('common.refresh')}
        </Button>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          {t('networks.forwardCreate')}
        </Button>
      </div>
      <QueryBoundary
        isLoading={forwardsQuery.isLoading}
        isError={forwardsQuery.isError}
        error={forwardsQuery.error}
        onRetry={() => void forwardsQuery.refetch()}
      >
        <Table<LxdNetworkForward>
          rowKey="listen_address"
          size="middle"
          pagination={false}
          dataSource={forwardsQuery.data ?? []}
          columns={columns}
          locale={{ emptyText: t('networks.forwardEmpty') }}
        />
      </QueryBoundary>
      <ForwardFormModal
        open={modalOpen}
        network={network}
        forward={editing}
        onClose={() => setModalOpen(false)}
      />
    </>
  );
}
