import {
  formatBytes,
  formatDuration,
  formatIncusTime,
  formatPercent,
  getInstancePrimaryIp,
  percentOf,
  shortFingerprint,
} from './format';
import type { LxdInstance } from '@/shared/types/instance';

describe('format helpers', () => {
  it('formats byte sizes with binary units', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
    expect(formatBytes(undefined)).toBe('—');
  });

  it('computes percentages safely', () => {
    expect(percentOf(50, 200)).toBe(25);
    expect(percentOf(300, 200)).toBe(100);
    expect(percentOf(10, 0)).toBe(0);
    expect(formatPercent(12.345, 1)).toBe('12.3%');
    expect(formatPercent(null)).toBe('—');
  });

  it('formats durations', () => {
    expect(formatDuration(3660)).toBe('1h 1m');
    expect(formatDuration(300)).toBe('5m');
    expect(formatDuration(-1)).toBe('—');
  });

  it('shortens fingerprints', () => {
    const fingerprint = 'aa:bb:cc:dd:ee:ff:00:11:22:33';
    expect(shortFingerprint(fingerprint)).toBe('aa:bb:cc:dd…22:33');
    expect(shortFingerprint('')).toBe('—');
  });

  it('formats Incus Go metadata timestamps', () => {
    expect(formatIncusTime(null)).toBe('—');
    expect(formatIncusTime('2026-11-09 13:00:14 +0000 UTC')).toMatch(
      /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/,
    );
    expect(formatIncusTime('not-a-date')).toBe('not-a-date');
  });

  it('picks the first global IPv4 address and skips loopback', () => {
    const instance = {
      state: {
        network: {
          lo: {
            addresses: [{ address: '127.0.0.1', family: 'inet', scope: 'global', netmask: '8' }],
          },
          eth0: {
            addresses: [
              { address: 'fe80::1', family: 'inet6', scope: 'link', netmask: '64' },
              { address: '10.0.0.8', family: 'inet', scope: 'global', netmask: '24' },
            ],
          },
        },
      },
    } as unknown as LxdInstance;

    expect(getInstancePrimaryIp(instance)).toBe('10.0.0.8');
    expect(getInstancePrimaryIp({ state: undefined } as LxdInstance)).toBe('—');
  });
});
