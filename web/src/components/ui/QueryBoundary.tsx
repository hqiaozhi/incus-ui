import { Alert, Button, Spin } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';

import { describeError } from '@/lib/errors';

interface QueryBoundaryProps {
  isLoading: boolean;
  isError: boolean;
  error?: unknown;
  onRetry?: () => void;
  loadingText?: string;
  children: ReactNode;
}

export function QueryBoundary({
  isLoading,
  isError,
  error,
  onRetry,
  loadingText,
  children,
}: QueryBoundaryProps) {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className="query-state">
        <Spin size="large" />
        <span>{loadingText ?? t('common.loading')}</span>
      </div>
    );
  }

  if (isError) {
    return (
      <Alert
        type="error"
        showIcon
        message={t('common.loadingError')}
        description={describeError(error, t)}
        action={
          onRetry ? (
            <Button size="small" onClick={onRetry}>
              {t('common.retry')}
            </Button>
          ) : undefined
        }
      />
    );
  }

  return <>{children}</>;
}
