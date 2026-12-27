import '@/lib/i18n';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as AntdApp } from 'antd';

import { ApiError } from '@/lib/http';

import { LoginForm } from './LoginForm';

const { loginMock, fetchCaptchaMock, verifyCaptchaMock } = vi.hoisted(() => ({
  loginMock: vi.fn(),
  fetchCaptchaMock: vi.fn(),
  verifyCaptchaMock: vi.fn(),
}));

vi.mock('../authContext', () => ({
  useAuth: () => ({ login: loginMock }),
}));

vi.mock('../api', () => ({
  fetchCaptcha: fetchCaptchaMock,
  verifyCaptcha: verifyCaptchaMock,
}));

describe('LoginForm', () => {
  beforeEach(() => {
    loginMock.mockReset();
    loginMock.mockResolvedValue(undefined);
    fetchCaptchaMock.mockReset();
    fetchCaptchaMock.mockResolvedValue({
      captcha_id: 'captcha-1',
      image: 'data:image/png;base64,iVBORw0KGgo=',
      expires_in: 300,
    });
    verifyCaptchaMock.mockReset();
    verifyCaptchaMock.mockResolvedValue({
      captcha_token: 'token-1',
      expires_in: 120,
    });
  });

  it('submits trimmed username, password and captcha', async () => {
    const onSuccess = vi.fn();
    render(
      <AntdApp>
        <LoginForm onSuccess={onSuccess} />
      </AntdApp>,
    );

    await screen.findByAltText('图形验证码');
    fireEvent.change(screen.getByLabelText('用户名'), { target: { value: ' admin ' } });
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'admin123456' } });
    fireEvent.change(screen.getByLabelText('验证码'), { target: { value: ' ab12 ' } });
    fireEvent.click(screen.getByRole('button', { name: /登\s*录/ }));

    await waitFor(() => expect(verifyCaptchaMock).toHaveBeenCalledWith('captcha-1', 'ab12'));
    await waitFor(() => expect(loginMock).toHaveBeenCalledWith('admin', 'admin123456', 'token-1'));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  });

  it('does not submit login when captcha verification fails', async () => {
    verifyCaptchaMock.mockRejectedValueOnce(new ApiError('invalid captcha', 400));
    render(
      <AntdApp>
        <LoginForm />
      </AntdApp>,
    );

    await screen.findByAltText('图形验证码');
    fireEvent.change(screen.getByLabelText('用户名'), { target: { value: 'admin' } });
    fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'admin123456' } });
    fireEvent.change(screen.getByLabelText('验证码'), { target: { value: 'bad' } });
    fireEvent.click(screen.getByRole('button', { name: /登\s*录/ }));

    await waitFor(() => expect(verifyCaptchaMock).toHaveBeenCalledTimes(1));
    expect(loginMock).not.toHaveBeenCalled();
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
    expect(await screen.findByText('请输入验证码')).toBeInTheDocument();
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('shows countdown and disables refresh when captcha requests are rate limited', async () => {
    fetchCaptchaMock.mockRejectedValueOnce(new ApiError('too many captcha requests', 429, 42));
    render(
      <AntdApp>
        <LoginForm />
      </AntdApp>,
    );

    expect(await screen.findByText('验证码请求过于频繁，请 42 秒后再试')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '点击刷新验证码' })).toBeDisabled();
    expect(fetchCaptchaMock).toHaveBeenCalledTimes(1);
  });
});
