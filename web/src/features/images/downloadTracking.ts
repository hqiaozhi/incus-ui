import type { LxdOperation } from '@/shared/types/operation';

export interface TrackedImageDownload {
  project: string;
  product: string;
  alias: string;
  server: string;
  startedAt: number;
}

export type TrackedImageDownloadMap = Record<string, TrackedImageDownload>;

export interface DownloadProgress {
  percent: number | null;
  detail: string | null;
}

const STORAGE_KEY = 'incus-ui:image-downloads';
const MAX_TRACKED_DOWNLOADS = 20;

/** 从操作 URL 中提取操作 ID。 */
export function parseOperationId(operationUrl?: string | null): string | null {
  if (!operationUrl) {
    return null;
  }
  const match = operationUrl.match(/\/operations\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

/** 解析 Incus 操作元数据中的 download_progress 文本。 */
export function parseDownloadProgress(
  metadata?: Record<string, unknown> | null,
): DownloadProgress {
  const raw = metadata?.download_progress;
  if (typeof raw !== 'string' || !raw.trim()) {
    return { percent: null, detail: null };
  }
  const text = raw.trim();
  const match = text.match(/(\d+)\s*%/);
  const percent = match ? Math.min(100, Math.max(0, Number(match[1]))) : null;
  return { percent, detail: text };
}

/** 判断操作是否为镜像下载任务。 */
export function isImageDownloadOperation(operation: LxdOperation): boolean {
  if (operation.class !== 'task') {
    return false;
  }
  if (operation.description === 'Downloading image') {
    return true;
  }
  const metadata = operation.metadata as Record<string, unknown> | undefined;
  return typeof metadata?.download_progress === 'string';
}

export function loadTrackedDownloads(): TrackedImageDownloadMap {
  if (typeof window === 'undefined') {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as TrackedImageDownloadMap;
  } catch {
    return {};
  }
}

export function saveTrackedDownloads(downloads: TrackedImageDownloadMap): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(downloads));
  } catch {
    // 存储不可用时仅丢失刷新后的任务映射，不影响下载本身。
  }
}

export function rememberTrackedDownload(
  operationId: string,
  info: TrackedImageDownload,
): TrackedImageDownloadMap {
  const current = loadTrackedDownloads();
  const merged = { ...current, [operationId]: info };
  const trimmed = Object.fromEntries(
    Object.entries(merged)
      .sort(([, a], [, b]) => b.startedAt - a.startedAt)
      .slice(0, MAX_TRACKED_DOWNLOADS),
  );
  saveTrackedDownloads(trimmed);
  return trimmed;
}
