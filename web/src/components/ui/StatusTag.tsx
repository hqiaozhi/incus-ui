import { Tag } from 'antd';
import { useTranslation } from 'react-i18next';

const STATUS_COLOR: Record<string, string> = {
  Running: 'success',
  Stopped: 'default',
  Error: 'error',
  Frozen: 'processing',
  Freezing: 'warning',
  Starting: 'warning',
  Stopping: 'warning',
  Restarting: 'warning',
  Rebuilding: 'warning',
  Migrating: 'warning',
};

export function StatusTag({ status }: { status: string }) {
  const { t } = useTranslation();
  const label = t(`instanceStatus.${status}`, { defaultValue: status });

  return (
    <Tag
      variant="filled"
      color={STATUS_COLOR[status] ?? 'default'}
      className="status-pill"
      style={{ marginInlineEnd: 0 }}
    >
      <span className="status-dot" aria-hidden="true" />
      {label}
    </Tag>
  );
}
