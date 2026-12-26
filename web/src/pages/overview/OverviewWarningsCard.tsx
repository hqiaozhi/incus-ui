import { Alert, Card } from 'antd';
import { useTranslation } from 'react-i18next';

import { useProjectContext } from '@/features/projects/projectContext';
import { useWarnings } from '@/features/warnings/queries';
import { formatDate } from '@/lib/format';

const WARNING_TONE = {
  high: 'error',
  moderate: 'warning',
  low: 'info',
} as const;

export function OverviewWarningsCard() {
  const { t } = useTranslation();
  const { project } = useProjectContext();
  const warnings = (useWarnings(project).data ?? []).filter(
    (warning) => warning.status !== 'resolved',
  );

  if (warnings.length === 0) {
    return null;
  }

  return (
    <Card className="apple-card" title={t('overview.activeWarnings')}>
      <div className="alert-stack">
        {warnings.slice(0, 3).map((warning) => (
          <Alert
            key={warning.uuid}
            type={WARNING_TONE[warning.severity] ?? 'info'}
            showIcon
            message={warning.last_message}
            description={`${warning.type} · ${formatDate(warning.last_seen_at)}`}
          />
        ))}
      </div>
    </Card>
  );
}
