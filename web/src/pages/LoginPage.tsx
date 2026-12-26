import { CloudServerOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';

import { LanguageSwitch } from '@/components/layout/LanguageSwitch';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { FullPageLoader } from '@/components/ui/FullPageLoader';
import { useAuth } from '@/features/auth/authContext';
import { LoginForm } from '@/features/auth/components/LoginForm';

interface LoginLocationState {
  from?: { pathname?: string };
}

export function LoginPage() {
  const { t } = useTranslation();
  const { user, isLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const from = (location.state as LoginLocationState | null)?.from?.pathname ?? '/';

  if (isLoading) {
    return <FullPageLoader />;
  }

  if (user) {
    return <Navigate to={from} replace />;
  }

  return (
    <div className="login-page">
      <div className="login-toolbar">
        <LanguageSwitch />
        <ThemeToggle />
      </div>
      <div className="login-card">
        <div className="login-brand">
          <span className="brand-mark" aria-hidden="true">
            <CloudServerOutlined />
          </span>
          <div>
            <h1 className="login-title">{t('common.appName')}</h1>
            <p className="login-subtitle">{t('auth.subtitle')}</p>
          </div>
        </div>
        <LoginForm onSuccess={() => navigate(from, { replace: true })} />
        <div className="login-hint">{t('auth.defaultHint')}</div>
      </div>
    </div>
  );
}
