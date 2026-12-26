import {
  CaretRightOutlined,
  DeleteOutlined,
  PauseOutlined,
  ReloadOutlined,
  StopOutlined,
  UndoOutlined,
} from '@ant-design/icons';
import { Button, Popconfirm, Space, Tooltip } from 'antd';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { LxdInstanceAction, LxdInstanceStatus } from '@/shared/types/instance';

interface InstanceActionButtonsProps {
  status: LxdInstanceStatus;
  busy?: boolean;
  showLabels?: boolean;
  deleteTitle: string;
  deleteDescription: string;
  onAction: (action: LxdInstanceAction) => void;
  onDelete: () => void;
}

interface ActionEntry {
  action: LxdInstanceAction;
  label: string;
  icon: ReactNode;
}

function actionsForStatus(status: LxdInstanceStatus): ActionEntry[] {
  if (status === 'Running') {
    return [
      { action: 'stop', label: 'stop', icon: <StopOutlined /> },
      { action: 'restart', label: 'restart', icon: <ReloadOutlined /> },
      { action: 'freeze', label: 'freeze', icon: <PauseOutlined /> },
    ];
  }
  if (status === 'Frozen') {
    return [
      { action: 'unfreeze', label: 'unfreeze', icon: <UndoOutlined /> },
      { action: 'stop', label: 'stop', icon: <StopOutlined /> },
    ];
  }
  if (status === 'Stopped') {
    return [{ action: 'start', label: 'start', icon: <CaretRightOutlined /> }];
  }
  return [];
}

export function InstanceActionButtons({
  status,
  busy,
  showLabels = false,
  deleteTitle,
  deleteDescription,
  onAction,
  onDelete,
}: InstanceActionButtonsProps) {
  const { t } = useTranslation();
  const actions = actionsForStatus(status);

  return (
    <Space size={4} wrap>
      {actions.map((entry) => {
        const label = t(`instances.${entry.label}`);
        const button = (
          <Button
            key={entry.action}
            size="small"
            icon={entry.icon}
            aria-label={label}
            disabled={busy}
            onClick={(event) => {
              event.stopPropagation();
              onAction(entry.action);
            }}
          >
            {showLabels ? label : null}
          </Button>
        );
        return showLabels ? (
          button
        ) : (
          <Tooltip key={entry.action} title={label}>
            {button}
          </Tooltip>
        );
      })}
      <Popconfirm
        title={deleteTitle}
        description={deleteDescription}
        okText={t('common.delete')}
        cancelText={t('common.cancel')}
        okButtonProps={{ danger: true, loading: busy }}
        onConfirm={(event) => {
          event?.stopPropagation();
          onDelete();
        }}
      >
        <Button
          size="small"
          danger
          icon={<DeleteOutlined />}
          aria-label={t('instances.delete')}
          disabled={busy}
          onClick={(event) => event.stopPropagation()}
        >
          {showLabels ? t('instances.delete') : null}
        </Button>
      </Popconfirm>
    </Space>
  );
}
