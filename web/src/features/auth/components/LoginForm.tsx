import { LockOutlined, ReloadOutlined, SafetyOutlined, UserOutlined } from '@ant-design/icons';
import { App, Button, Form, Input, Spin } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';
import { ApiError } from '@/lib/http';

import { fetchCaptcha, type CaptchaChallenge } from '../api';
import { useAuth } from '../authContext';

interface LoginFormValues {
  username: string;
  password: string;
  captcha: string;
}

interface LoginFormProps {
  onSuccess?: () => void;
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { login } = useAuth();
  const [form] = Form.useForm<LoginFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const [captcha, setCaptcha] = useState<CaptchaChallenge | null>(null);
  const [captchaLoading, setCaptchaLoading] = useState(true);

  const refreshCaptcha = useCallback(async () => {
    setCaptchaLoading(true);
    try {
      setCaptcha(await fetchCaptcha());
    } catch {
      setCaptcha(null);
    } finally {
      setCaptchaLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchCaptcha()
      .then((challenge) => {
        if (active) {
          setCaptcha(challenge);
        }
      })
      .catch(() => {
        if (active) {
          setCaptcha(null);
        }
      })
      .finally(() => {
        if (active) {
          setCaptchaLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleFinish = async (values: LoginFormValues) => {
    if (!captcha) {
      message.error(t('auth.captchaLoadFailed'));
      void refreshCaptcha();
      return;
    }
    setSubmitting(true);
    try {
      await login(
        values.username.trim(),
        values.password,
        captcha.captcha_id,
        values.captcha.trim(),
      );
      onSuccess?.();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        message.error(t('auth.invalidCredentials'));
      } else if (error instanceof ApiError && error.status === 400) {
        message.error(t('auth.captchaInvalid'));
      } else {
        message.error(describeError(error, t, 'auth.invalidCredentials'));
      }
      form.setFieldValue('captcha', '');
      void refreshCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Form<LoginFormValues>
      form={form}
      className="login-form"
      layout="horizontal"
      labelAlign="start"
      labelCol={{ flex: '76px' }}
      wrapperCol={{ flex: '1' }}
      colon={false}
      requiredMark={false}
      size="large"
      onFinish={(values) => void handleFinish(values)}
    >
      <Form.Item
        name="username"
        label={t('auth.username')}
        rules={[{ required: true, message: t('auth.usernameRequired') }]}
      >
        <Input
          prefix={<UserOutlined />}
          placeholder={t('auth.usernamePlaceholder')}
          autoComplete="username"
          allowClear
        />
      </Form.Item>
      <Form.Item
        name="password"
        label={t('auth.password')}
        rules={[{ required: true, message: t('auth.passwordRequired') }]}
      >
        <Input.Password
          prefix={<LockOutlined />}
          placeholder={t('auth.passwordPlaceholder')}
          autoComplete="current-password"
        />
      </Form.Item>
      <Form.Item
        name="captcha"
        label={t('auth.captcha')}
        rules={[{ required: true, message: t('auth.captchaRequired') }]}
      >
        <Input
          className="captcha-input"
          prefix={<SafetyOutlined />}
          placeholder={t('auth.captchaPlaceholder')}
          autoComplete="off"
          maxLength={8}
          suffix={
            <button
              type="button"
              className="captcha-refresh"
              onClick={() => void refreshCaptcha()}
              aria-label={t('auth.captchaRefresh')}
              title={t('auth.captchaRefresh')}
              disabled={captchaLoading}
            >
              {captcha ? (
                <img
                  className="captcha-image"
                  src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(captcha.image)}`}
                  alt={t('auth.captchaAlt')}
                />
              ) : captchaLoading ? (
                <Spin size="small" />
              ) : (
                <ReloadOutlined />
              )}
            </button>
          }
        />
      </Form.Item>
      <Form.Item>
        <Button type="primary" htmlType="submit" block loading={submitting}>
          {submitting ? t('auth.loggingIn') : t('auth.login')}
        </Button>
      </Form.Item>
    </Form>
  );
}
