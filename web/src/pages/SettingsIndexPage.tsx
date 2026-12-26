import { Navigate } from 'react-router-dom';

import { useAuth } from '@/features/auth/authContext';

/** 设置默认页：管理员进入后端配置，普通用户进入系统信息。 */
export function SettingsIndexPage() {
  const { user } = useAuth();
  return (
    <Navigate to={user?.role === 'admin' ? '/settings/backend' : '/settings/system'} replace />
  );
}
