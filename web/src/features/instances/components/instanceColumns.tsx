import { Tag, type TableProps } from 'antd';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { StatusTag } from '@/components/ui/StatusTag';
import {
  formatBytes,
  formatDate,
  formatPercent,
  getInstancePrimaryIp,
  percentOf,
} from '@/lib/format';
import type { LxdInstance, LxdInstanceAction } from '@/shared/types/instance';

import {
  InstanceActionButtons,
  type InstanceActionOptions,
} from './InstanceActionButtons';

interface InstanceColumnOptions {
  busyName?: string;
  onAction: (name: string, action: LxdInstanceAction, options?: InstanceActionOptions) => void;
  onDelete: (name: string) => void;
}

export function useInstanceColumns({
  busyName,
  onAction,
  onDelete,
}: InstanceColumnOptions): TableProps<LxdInstance>['columns'] {
  const { t } = useTranslation();

  return [
    {
      title: t('instances.name'),
      dataIndex: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (name: string) => (
        <Link
          to={`/instances/${encodeURIComponent(name)}`}
          onClick={(event) => event.stopPropagation()}
        >
          {name}
        </Link>
      ),
    },
    {
      title: t('instances.status'),
      dataIndex: 'status',
      width: 116,
      render: (status: string) => <StatusTag status={status} />,
    },
    {
      title: t('instances.type'),
      dataIndex: 'type',
      width: 108,
      render: (type: string) => (
        <Tag variant="filled">
          {type === 'virtual-machine' ? t('instances.typeVm') : t('instances.typeContainer')}
        </Tag>
      ),
    },
    {
      title: t('instances.ipv4'),
      key: 'ipv4',
      width: 136,
      render: (_, record) => <span className="mono">{getInstancePrimaryIp(record)}</span>,
    },
    {
      title: t('instances.memory'),
      key: 'memory',
      width: 170,
      render: (_, record) => {
        const memory = record.state?.memory;
        if (!memory || !memory.total) {
          return '—';
        }
        const percent = percentOf(memory.usage, memory.total);
        return `${formatPercent(percent)} (${formatBytes(memory.usage)})`;
      },
    },
    {
      title: t('common.created'),
      dataIndex: 'created_at',
      width: 150,
      render: (value: string) => formatDate(value),
    },
    {
      title: t('common.actions'),
      key: 'actions',
      width: 170,
      render: (_, record) => (
        <InstanceActionButtons
          instanceName={record.name}
          status={record.status}
          busy={busyName === record.name}
          deleteTitle={t('instances.deleteConfirmTitle')}
          deleteDescription={t('instances.deleteConfirmDesc', { name: record.name })}
          onAction={(action, options) => onAction(record.name, action, options)}
          onDelete={() => onDelete(record.name)}
        />
      ),
    },
  ];
}
