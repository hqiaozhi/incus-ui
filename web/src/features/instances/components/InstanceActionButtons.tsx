import {
  CaretRightOutlined,
  DeleteOutlined,
  PauseOutlined,
  ReloadOutlined,
  StopOutlined,
  UndoOutlined,
} from '@ant-design/icons';
import { App, Button, Space, Tooltip } from 'antd';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { LxdInstanceAction, LxdInstanceStatus } from '@/shared/types/instance';

export interface InstanceActionOptions {
  force?: boolean;
}

interface InstanceActionButtonsProps {
  instanceName: string;
  status: LxdInstanceStatus;
  busy?: boolean;
  showLabels?: boolean;
  deleteTitle: string;
  deleteDescription: string;
  onAction: (action: LxdInstanceAction, options?: InstanceActionOptions) => void;
  onDelete: () => void;
}

const CONFIRM_ACTIONS: LxdInstanceAction[] = ['stop', 'restart', 'freeze'];

interface ActionEntry {
  action: LxdInstanceAction;
  label: string;
  icon: ReactNode;
  force?: boolean;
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
  if (status === 'Error') {
    return [
      { action: 'start', label: 'start', icon: <CaretRightOutlined /> },
      { action: 'stop', label: 'forceStop', icon: <StopOutlined />, force: true },
    ];
  }
  // 过渡态（Starting / Stopping / Restarting / Freezing / Rebuilding / Migrating）提供强制停止
  return [{ action: 'stop', label: 'forceStop', icon: <StopOutlined />, force: true }];
}

export function InstanceActionButtons({
  instanceName,
  status,
  busy,
  showLabels = false,
  deleteTitle,
  deleteDescription,
  onAction,
  onDelete,
}: InstanceActionButtonsProps) {
  const { t } = useTranslation();
  const { modal } = App.useApp();
  const actions = actionsForStatus(status);

  const runEntry = (entry: ActionEntry, label: string) => {
    const exec = () => {
      if (entry.force) {
        onAction(entry.action, { force: true });
      } else {
        onAction(entry.action);
      }
    };
    if (!CONFIRM_ACTIONS.includes(entry.action)) {
      exec();
      return;
    }
    const key = entry.force ? 'forceStop' : entry.action;
    modal.confirm({
      title: t(`instances.${key}ConfirmTitle`),
      content: t(`instances.${key}ConfirmDesc`, { name: instanceName }),
      okText: label,
      cancelText: t('common.cancel'),
      okButtonProps: { danger: entry.force || entry.action === 'stop' },
      onOk: exec,
    });
  };

  return (
    <Space size={4} wrap>
      {actions.map((entry) => {
        const label = t(`instances.${entry.label}`);
        const buttonKey = `${entry.action}-${entry.label}`;
        const button = (
          <Button
            key={buttonKey}
            size="small"
            icon={entry.icon}
            aria-label={label}
            disabled={busy}
            danger={entry.force}
            onClick={(event) => {
              event.stopPropagation();
              runEntry(entry, label);
            }}
          >
            {showLabels ? label : null}
          </Button>
        );
        return showLabels ? (
          button
        ) : (
          <Tooltip key={buttonKey} title={label}>
            {button}
          </Tooltip>
        );
      })}
      <Button
        size="small"
        danger
        icon={<DeleteOutlined />}
        aria-label={t('instances.delete')}
        disabled={busy}
        onClick={(event) => {
          event.stopPropagation();
          modal.confirm({
            title: deleteTitle,
            content: deleteDescription,
            okText: t('common.delete'),
            cancelText: t('common.cancel'),
            okButtonProps: { danger: true },
            onOk: onDelete,
          });
        }}
      >
        {showLabels ? t('instances.delete') : null}
      </Button>
    </Space>
  );
}
