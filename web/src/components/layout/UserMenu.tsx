import { LockOutlined, LogoutOutlined, UserOutlined } from '@ant-design/icons';
import { Avatar, Button, Dropdown, type MenuProps } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '@/features/auth/authContext';
import { ChangePasswordModal } from '@/features/auth/components/ChangePasswordModal';

export function UserMenu() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [passwordOpen, setPasswordOpen] = useState(false);

  if (!user) {
    return null;
  }

  const displayName = user.display_name || user.username;
  const roleLabel = user.role === 'admin' ? t('header.admin') : t('header.user');

  const items: MenuProps['items'] = [
    {
      key: 'profile',
      disabled: true,
      label: (
        <div className="user-menu-profile">
          <strong>{displayName}</strong>
          <span>
            {user.username} · {roleLabel}
          </span>
        </div>
      ),
    },
    { type: 'divider' },
    { key: 'password', icon: <LockOutlined />, label: t('auth.changePassword') },
    { key: 'logout', icon: <LogoutOutlined />, label: t('auth.logout'), danger: true },
  ];

  const handleClick: MenuProps['onClick'] = ({ key }) => {
    if (key === 'password') {
      setPasswordOpen(true);
    }
    if (key === 'logout') {
      void logout().then(() => navigate('/login', { replace: true }));
    }
  };

  return (
    <>
      <Dropdown menu={{ items, onClick: handleClick }} trigger={['click']}>
        <Button type="text" className="user-menu-button">
          <Avatar
            size={28}
            icon={<UserOutlined />}
            style={{ background: 'linear-gradient(135deg, #007AFF, #5856D6)' }}
          />
          <span className="user-menu-name">{displayName}</span>
        </Button>
      </Dropdown>
      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </>
  );
}
