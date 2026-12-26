import { Button, Result } from 'antd';
import { Component, type ErrorInfo, type ReactNode } from 'react';

import i18n from '@/lib/i18n';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled UI error', error, info);
  }

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <Result
        status="error"
        title={i18n.t('common.loadingError')}
        extra={
          <Button type="primary" onClick={() => window.location.reload()}>
            {i18n.t('common.retry')}
          </Button>
        }
      />
    );
  }
}
