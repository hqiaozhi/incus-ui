import type { TFunction } from 'i18next';

import { ApiError } from './http';

/** 将请求异常转换为可展示的文案（网络/权限/后端错误分类处理）。 */
export function describeError(
  error: unknown,
  t: TFunction,
  fallbackKey = 'errors.generic',
): string {
  if (error instanceof ApiError) {
    if (error.status === 502 || error.status === 503 || error.status === 504) {
      return t('errors.backendUnavailable');
    }
    if (error.status === 403) {
      return t('errors.forbidden');
    }
    if (error.status === 404) {
      return t('errors.notFound');
    }
    return error.message || t(fallbackKey);
  }
  if (error instanceof TypeError) {
    return t('errors.backendUnavailable');
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return t(fallbackKey);
}
