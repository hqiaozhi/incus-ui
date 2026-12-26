import { ReloadOutlined } from '@ant-design/icons';
import { Button, Empty, Select } from 'antd';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { QueryBoundary } from '@/components/ui/QueryBoundary';

import { useInstanceLog, useInstanceLogs } from '../queries';

interface LogsPanelProps {
  project: string;
  instanceName: string;
}

export function LogsPanel({ project, instanceName }: LogsPanelProps) {
  const { t } = useTranslation();
  const logsQuery = useInstanceLogs(project, instanceName);
  const [selected, setSelected] = useState<string>();
  const files = useMemo(
    () => (logsQuery.data ?? []).map((path) => path.split('/').pop() ?? path),
    [logsQuery.data],
  );
  const activeFile = selected && files.includes(selected) ? selected : files[0];

  const logQuery = useInstanceLog(project, instanceName, activeFile);

  return (
    <>
      <div className="filter-bar">
        <Select
          value={activeFile}
          onChange={setSelected}
          placeholder={t('instances.logsPlaceholder')}
          style={{ minWidth: 240 }}
          disabled={files.length === 0}
          options={files.map((file) => ({ value: file, label: file }))}
        />
        <div className="filter-spacer" />
        <Button
          icon={<ReloadOutlined />}
          onClick={() => {
            void logsQuery.refetch();
            void logQuery.refetch();
          }}
        >
          {t('common.refresh')}
        </Button>
      </div>
      <QueryBoundary
        isLoading={logsQuery.isLoading}
        isError={logsQuery.isError}
        error={logsQuery.error}
        onRetry={() => void logsQuery.refetch()}
      >
        {files.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('instances.logsEmpty')} />
        ) : (
          <QueryBoundary
            isLoading={logQuery.isLoading}
            isError={logQuery.isError}
            error={logQuery.error}
            onRetry={() => void logQuery.refetch()}
          >
            <pre className="log-viewer">{logQuery.data ?? ''}</pre>
          </QueryBoundary>
        )}
      </QueryBoundary>
    </>
  );
}
