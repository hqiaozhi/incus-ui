import dayjs from 'dayjs';

import type { LxdInstance } from '@/shared/types/instance';

const BYTE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];

export function formatBytes(bytes?: number | null, decimals = 1): string {
  if (bytes === undefined || bytes === null || Number.isNaN(bytes)) {
    return '—';
  }
  if (bytes < 0) {
    return '—';
  }
  if (bytes === 0) {
    return '0 B';
  }
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), BYTE_UNITS.length - 1);
  const value = bytes / 1024 ** exponent;
  const digits = exponent === 0 ? 0 : decimals;
  return `${value.toFixed(digits)} ${BYTE_UNITS[exponent]}`;
}

export function formatDate(value?: string | null, pattern = 'YYYY-MM-DD HH:mm'): string {
  if (!value) {
    return '—';
  }
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format(pattern) : '—';
}

const GO_TIME_PATTERN =
  /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.\d+)?\s*([+-]\d{2})(\d{2})(?:\s+\S+)?$/;

/** 格式化 Incus 元数据中的 Go 时间字符串（如 `2026-11-09 13:00:14 +0000 UTC`）。 */
export function formatIncusTime(value?: string | null, pattern = 'YYYY-MM-DD HH:mm:ss'): string {
  if (!value) {
    return '—';
  }
  const trimmed = value.trim();
  const match = GO_TIME_PATTERN.exec(trimmed);
  if (match) {
    const parsed = dayjs(`${match[1]}T${match[2]}${match[3]}:${match[4]}`);
    if (parsed.isValid()) {
      return parsed.format(pattern);
    }
  }
  const parsed = dayjs(trimmed);
  return parsed.isValid() ? parsed.format(pattern) : trimmed;
}

export function formatDuration(seconds?: number | null): string {
  if (seconds === undefined || seconds === null || Number.isNaN(seconds) || seconds < 0) {
    return '—';
  }
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

export function formatCpuSeconds(usageNanoseconds?: number | null): string {
  if (usageNanoseconds === undefined || usageNanoseconds === null) {
    return '—';
  }
  return `${(usageNanoseconds / 1_000_000_000).toFixed(2)} s`;
}

export function formatPercent(value?: number | null, decimals = 0): string {
  if (value === undefined || value === null || Number.isNaN(value)) {
    return '—';
  }
  return `${value.toFixed(decimals)}%`;
}

export function percentOf(usage?: number | null, total?: number | null): number {
  if (!usage || !total || total <= 0) {
    return 0;
  }
  return Math.min((usage / total) * 100, 100);
}

export function shortId(value?: string | null, length = 12): string {
  if (!value) {
    return '—';
  }
  return value.length <= length ? value : `${value.slice(0, length)}…`;
}

export function shortFingerprint(value?: string | null): string {
  if (!value) {
    return '—';
  }
  const parts = value.split(':');
  if (parts.length > 4) {
    return `${parts.slice(0, 4).join(':')}…${parts.slice(-2).join(':')}`;
  }
  return shortId(value, 16);
}

/** 提取实例的首个全局 IPv4 地址（跳过回环地址）。 */
export function getInstancePrimaryIp(instance: LxdInstance): string {
  const networks = instance.state?.network;
  if (!networks) {
    return '—';
  }
  for (const [name, network] of Object.entries(networks)) {
    if (name === 'lo') {
      continue;
    }
    const address = network.addresses?.find(
      (item) => item.family === 'inet' && item.scope === 'global',
    );
    if (address) {
      return address.address;
    }
  }
  return '—';
}
