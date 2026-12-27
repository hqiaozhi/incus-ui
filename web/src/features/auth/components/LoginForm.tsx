import { LockOutlined, ReloadOutlined, SafetyOutlined, UserOutlined } from '@ant-design/icons';
import { App, Button, Form, Input, Spin } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';
import { ApiError } from '@/lib/http';

import { fetchCaptcha, verifyCaptcha, type CaptchaChallenge } from '../api';
import { useAuth } from '../authContext';

interface LoginFormValues {
  username: string;
  password: string;
  captcha: string;
}

interface LoginFormProps {
  onSuccess?: () => void;
}

type CaptchaError = { kind: 'rateLimited'; seconds: number } | { kind: 'loadFailed' };

function toCaptchaError(error: unknown): CaptchaError {
  if (error instanceof ApiError && error.status === 429) {
    const seconds = error.retryAfter && error.retryAfter > 0 ? error.retryAfter : 60;
    return { kind: 'rateLimited', seconds };
  }
  return { kind: 'loadFailed' };
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { login } = useAuth();
  const [form] = Form.useForm<LoginFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const [captcha, setCaptcha] = useState<CaptchaChallenge | null>(null);
  const [captchaLoading, setCaptchaLoading] = useState(true);
  const [captchaError, setCaptchaError] = useState<CaptchaError | null>(null);
  const [captchaCooldown, setCaptchaCooldown] = useState(0);

  const loadCaptcha = useCallback(async () => {
    setCaptchaLoading(true);
    try {
      const challenge = await fetchCaptcha();
      setCaptcha(challenge);
      setCaptchaError(null);
      setCaptchaCooldown(0);
    } catch (error) {
      const parsed = toCaptchaError(error);
      setCaptchaError(parsed);
      if (parsed.kind === 'rateLimited') {
        setCaptchaCooldown(parsed.seconds);
      }
    } finally {
      setCaptchaLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchCaptcha()
      .then((challenge) => {
        if (!active) {
          return;
        }
        setCaptcha(challenge);
        setCaptchaError(null);
        setCaptchaCooldown(0);
      })
      .catch((error: unknown) => {
        if (!active) {
          return;
        }
        const parsed = toCaptchaError(error);
        setCaptchaError(parsed);
        if (parsed.kind === 'rateLimited') {
          setCaptchaCooldown(parsed.seconds);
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

  useEffect(() => {
    if (captchaCooldown <= 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      setCaptchaCooldown((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [captchaCooldown]);

  const refreshCaptcha = useCallback(() => {
    if (captchaLoading || captchaCooldown > 0) {
      return;
    }
    void loadCaptcha();
  }, [captchaCooldown, captchaLoading, loadCaptcha]);

  const captchaErrorMessage =
    captchaError?.kind === 'rateLimited'
      ? captchaCooldown > 0
        ? t('auth.captchaRateLimitedSeconds', { seconds: captchaCooldown })
        : t('auth.captchaRateLimited')
      : captchaError?.kind === 'loadFailed'
        ? t('auth.captchaLoadFailed')
        : null;

  const handleFinish = async (values: LoginFormValues) => {
    if (captchaCooldown > 0) {
      message.error(t('auth.captchaRateLimitedSeconds', { seconds: captchaCooldown }));
      return;
    }
    if (!captcha) {
      message.error(t('auth.captchaLoadFailed'));
      refreshCaptcha();
      return;
    }
    setSubmitting(true);
    try {
      let captchaToken: string;
      try {
        const verification = await verifyCaptcha(captcha.captcha_id, values.captcha.trim());
        captchaToken = verification.captcha_token;
      } catch (error) {
        if (error instanceof ApiError && error.status === 429) {
          const seconds = error.retryAfter && error.retryAfter > 0 ? error.retryAfter : 60;
          setCaptchaError({ kind: 'rateLimited', seconds });
          setCaptchaCooldown(seconds);
          message.error(t('auth.captchaRateLimitedSeconds', { seconds }));
        } else if (error instanceof ApiError && error.status === 400) {
          message.error(t('auth.captchaInvalid'));
          setCaptcha(null);
          form.setFieldValue('captcha', '');
          void loadCaptcha();
        } else {
          message.error(describeError(error, t, 'auth.captchaLoadFailed'));
        }
        return;
      }
      try {
        await login(values.username.trim(), values.password, captchaToken);
        onSuccess?.();
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          message.error(t('auth.invalidCredentials'));
        } else if (error instanceof ApiError && error.status === 400) {
          message.error(t('auth.captchaInvalid'));
        } else {
          message.error(describeError(error, t, 'auth.invalidCredentials'));
        }
        setCaptcha(null);
        form.setFieldValue('captcha', '');
        void loadCaptcha();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Form<LoginFormValues>
      form={form}
      className="login-form"
      layout="vertical"
      requiredMark={false}
      colon={false}
      size="large"
      onFinish={(values) => void handleFinish(values)}
    >
      <Form.Item
        className="login-field"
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
        className="login-field"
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
        className="login-field login-field-captcha"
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
              onClick={refreshCaptcha}
              aria-label={t('auth.captchaRefresh')}
              title={
                captchaCooldown > 0
                  ? t('auth.captchaRateLimitedSeconds', { seconds: captchaCooldown })
                  : t('auth.captchaRefresh')
              }
              disabled={captchaLoading || captchaCooldown > 0}
            >
              {captcha ? (
                <img className="captcha-image" src={captcha.image} alt={t('auth.captchaAlt')} />
              ) : captchaLoading ? (
                <Spin size="small" />
              ) : captchaCooldown > 0 ? (
                <span className="captcha-cooldown">{captchaCooldown}s</span>
              ) : (
                <ReloadOutlined />
              )}
            </button>
          }
        />
      </Form.Item>
      {captchaErrorMessage ? (
        <div className="login-captcha-error" role="alert">
          {captchaErrorMessage}
        </div>
      ) : null}
      <Form.Item className="login-submit-item">
        <Button
          className="login-submit"
          type="primary"
          htmlType="submit"
          block
          loading={submitting}
        >
          {submitting ? t('auth.loggingIn') : t('auth.login')}
        </Button>
      </Form.Item>
    </Form>
  );
}
