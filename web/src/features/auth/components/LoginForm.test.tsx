import '@/lib/i18n';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as AntdApp } from 'antd';

import { LoginForm } from './LoginForm';

const { loginMock } = vi.hoisted(() => ({ loginMock: vi.fn() }));

vi.mock('../authContext', () => ({
  useAuth: () => ({ login: loginMock }),
}));

describe('LoginForm', () => {
  beforeEach(() => {
    loginMock.mockReset();
    loginMock.mockResolvedValue(undefined);
  });

  it('submits trimmed username and password', async () => {
    const onSuccess = vi.fn();
    render(
      <AntdApp>
        <LoginForm onSuccess={onSuccess} />
      </AntdApp>,
    );

    fireEvent.change(screen.getByLabelText('用户名'), { target: { value: ' admin ' } });
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'admin123456' } });
    fireEvent.click(screen.getByRole('button', { name: /登\s*录/ }));

    await waitFor(() => expect(loginMock).toHaveBeenCalledWith('admin', 'admin123456'));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  });

  it('shows validation errors when fields are empty', async () => {
    render(
      <AntdApp>
        <LoginForm />
      </AntdApp>,
    );

    fireEvent.click(screen.getByRole('button', { name: /登\s*录/ }));

    expect(await screen.findByText('请输入用户名')).toBeInTheDocument();
    expect(await screen.findByText('请输入密码')).toBeInTheDocument();
    expect(loginMock).not.toHaveBeenCalled();
  });
});
