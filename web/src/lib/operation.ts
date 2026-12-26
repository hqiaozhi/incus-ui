import type { LxdOperation } from '@/shared/types/operation';

import { ApiError, incusRequest, type LxdEnvelope } from './http';

const POLL_INTERVAL_MS = 600;

function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, milliseconds);
  });
}

/** 轮询 Incus 异步操作，直到成功或失败，成功时返回最终操作对象。 */
export async function waitForOperation(
  operationUrl: string,
  timeoutMs = 120_000,
): Promise<LxdOperation | null> {
  if (!operationUrl) {
    return null;
  }
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const response = await incusRequest<LxdOperation>(operationUrl);
    const operation = response.metadata;
    if (operation.status === 'Success') {
      return operation;
    }
    if (operation.status === 'Failure' || operation.status === 'Cancelled') {
      throw new ApiError(operation.err || `operation ${operation.status.toLowerCase()}`, 500);
    }
    await sleep(POLL_INTERVAL_MS);
  }
  throw new ApiError('operation timed out', 504);
}

/** 对于异步返回的接口，等待操作结束后返回 metadata。 */
export async function settleOperation<T>(response: LxdEnvelope<T>, timeoutMs?: number): Promise<T> {
  if (response.type === 'async' && response.operation) {
    await waitForOperation(response.operation, timeoutMs);
  }
  return response.metadata;
}
