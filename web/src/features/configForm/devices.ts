import type { LxdDevices } from '@/shared/types/device';

import { nextFormId } from './ids';
import type { DeviceKind, ConfigDeviceFormItem } from './types';

export const OTHER_DEVICE_TYPES = [
  'usb',
  'tpm',
  'pci',
  'infiniband',
  'unix-char',
  'unix-block',
  'unix-hotplug',
] as const;

export type OtherDeviceType = (typeof OTHER_DEVICE_TYPES)[number];

export const OTHER_DEVICE_FIELDS: Record<string, string[]> = {
  usb: ['busnum', 'devnum', 'serial', 'vendorid', 'productid', 'uid', 'gid', 'mode', 'required'],
  tpm: ['path', 'pathrm'],
  pci: ['address'],
  infiniband: ['hwaddr', 'mtu', 'nictype', 'parent'],
  'unix-char': ['source', 'path', 'major', 'minor', 'mode', 'uid', 'gid', 'required'],
  'unix-block': ['source', 'path', 'major', 'minor', 'mode', 'uid', 'gid', 'required'],
  'unix-hotplug': ['vendorid', 'productid', 'uid', 'gid', 'mode', 'required'],
};

export const OTHER_DEVICE_BOOL_KEYS = new Set(['required']);

const DISK_KEYS = [
  'path',
  'pool',
  'source',
  'size',
  'readonly',
  'recursive',
  'required',
  'shift',
  'limits.read',
  'limits.write',
];

const NIC_KEYS = [
  'network',
  'parent',
  'nictype',
  'hwaddr',
  'ipv4.address',
  'ipv6.address',
  'security.acls',
  'security.acls.default.egress.action',
  'security.acls.default.ingress.action',
];

const GPU_KEYS = ['gputype', 'id', 'pci', 'vendorid', 'productid'];
const PROXY_KEYS = ['bind', 'nat', 'listen', 'connect'];

function toStringRecord(raw: Record<string, unknown>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value !== undefined && value !== null && typeof value !== 'object') {
      result[key] = String(value);
    }
  }
  return result;
}

function pickKeys(record: Record<string, string>, keys: string[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const key of keys) {
    if (record[key] !== undefined) result[key] = record[key];
  }
  return result;
}

function omitKeys(record: Record<string, string>, keys: string[]): Record<string, string> {
  const excluded = new Set([...keys, 'type']);
  return Object.fromEntries(Object.entries(record).filter(([key]) => !excluded.has(key)));
}

function assignNonEmpty(
  target: Record<string, string>,
  source: Record<string, string | undefined>,
) {
  for (const [key, raw] of Object.entries(source)) {
    const value = raw?.trim();
    if (value) target[key] = value;
  }
}

export interface ProxyAddressParts {
  type: string;
  address: string;
  port: string;
}

export function parseProxyAddress(value?: string): ProxyAddressParts {
  if (!value?.trim()) return { type: 'tcp', address: '', port: '' };
  const text = value.trim();
  const separator = text.indexOf(':');
  const type = separator >= 0 ? text.slice(0, separator) : 'tcp';
  const rest = separator >= 0 ? text.slice(separator + 1) : text;
  if (type === 'unix') return { type, address: rest, port: '' };
  const lastColon = rest.lastIndexOf(':');
  if (lastColon >= 0) {
    return { type, address: rest.slice(0, lastColon), port: rest.slice(lastColon + 1) };
  }
  return { type, address: rest, port: '' };
}

export function composeProxyAddress(type?: string, address?: string, port?: string): string {
  const protocol = type?.trim() || 'tcp';
  const host = address?.trim() ?? '';
  if (!host) return '';
  if (protocol === 'unix') return `unix:${host}`;
  const portText = port?.trim() ?? '';
  return portText ? `${protocol}:${host}:${portText}` : `${protocol}:${host}`;
}

export function deviceKindOf(deviceType: string): DeviceKind {
  if (
    deviceType === 'disk' ||
    deviceType === 'nic' ||
    deviceType === 'gpu' ||
    deviceType === 'proxy'
  ) {
    return deviceType;
  }
  return 'other';
}

function createItem(
  name: string,
  kind: DeviceKind,
  deviceType: string,
  fields: Record<string, string>,
  bare: Record<string, string>,
): ConfigDeviceFormItem {
  return { id: nextFormId('dev'), name, originalName: name, kind, deviceType, fields, bare };
}

function parseProxyFields(record: Record<string, string>): Record<string, string> {
  const listen = parseProxyAddress(record.listen);
  const connect = parseProxyAddress(record.connect);
  return {
    bind: record.bind ?? 'host',
    nat: record.nat ?? 'false',
    listenType: listen.type,
    listenAddr: listen.address,
    listenPort: listen.port,
    connectType: connect.type,
    connectAddr: connect.address,
    connectPort: connect.port,
  };
}

function parseDevice(name: string, raw: Record<string, unknown>): ConfigDeviceFormItem {
  const record = toStringRecord(raw);
  const deviceType = record.type ?? 'unknown';
  const kind = deviceKindOf(deviceType);

  if (kind === 'disk') {
    return createItem(name, kind, 'disk', pickKeys(record, DISK_KEYS), omitKeys(record, DISK_KEYS));
  }
  if (kind === 'nic') {
    return createItem(name, kind, 'nic', pickKeys(record, NIC_KEYS), omitKeys(record, NIC_KEYS));
  }
  if (kind === 'gpu') {
    const fields = pickKeys(record, GPU_KEYS);
    if (!fields.gputype) fields.gputype = 'physical';
    return createItem(name, kind, 'gpu', fields, omitKeys(record, GPU_KEYS));
  }
  if (kind === 'proxy') {
    return createItem(name, kind, 'proxy', parseProxyFields(record), omitKeys(record, PROXY_KEYS));
  }
  const allowed = OTHER_DEVICE_FIELDS[deviceType] ?? [];
  const fields = pickKeys(record, allowed);
  return createItem(name, kind, deviceType, fields, omitKeys(record, allowed));
}

export function parseDevices(devices?: LxdDevices | null): ConfigDeviceFormItem[] {
  return Object.entries(devices ?? {}).map(([name, raw]) =>
    parseDevice(name, (raw ?? {}) as unknown as Record<string, unknown>),
  );
}

export function buildDevicePayload(item: ConfigDeviceFormItem): Record<string, string> {
  const payload: Record<string, string> = { ...item.bare };
  if (item.kind === 'proxy') {
    assignNonEmpty(payload, { bind: item.fields.bind, nat: item.fields.nat });
    const listen = composeProxyAddress(
      item.fields.listenType,
      item.fields.listenAddr,
      item.fields.listenPort,
    );
    const connect = composeProxyAddress(
      item.fields.connectType,
      item.fields.connectAddr,
      item.fields.connectPort,
    );
    if (listen) payload.listen = listen;
    if (connect) payload.connect = connect;
    if (item.fields.bind === 'instance') delete payload.nat;
  } else {
    assignNonEmpty(payload, item.fields);
    if (item.kind === 'nic') {
      if (item.fields.parent?.trim()) delete payload.network;
      else delete payload.parent;
    }
  }
  payload.type = item.deviceType;
  return payload;
}

export function buildDevicesRecord(
  items: ConfigDeviceFormItem[],
): Record<string, Record<string, string>> {
  const result: Record<string, Record<string, string>> = {};
  for (const item of items) {
    const name = item.name.trim();
    if (!name) continue;
    result[name] = buildDevicePayload(item);
  }
  return result;
}

export function describeDevice(item: ConfigDeviceFormItem): string {
  const fields = item.fields;
  if (item.kind === 'disk') {
    return (
      [
        fields.path && `path=${fields.path}`,
        fields.pool && `pool=${fields.pool}`,
        fields.source && `source=${fields.source}`,
        fields.size && `size=${fields.size}`,
      ]
        .filter(Boolean)
        .join(' · ') || '—'
    );
  }
  if (item.kind === 'nic') {
    return (
      [
        fields.network && `network=${fields.network}`,
        fields.parent && `parent=${fields.parent}`,
        fields.nictype && `nictype=${fields.nictype}`,
        fields.hwaddr && `hwaddr=${fields.hwaddr}`,
        fields['ipv4.address'] && `ipv4=${fields['ipv4.address']}`,
        fields['ipv6.address'] && `ipv6=${fields['ipv6.address']}`,
      ]
        .filter(Boolean)
        .join(' · ') || '—'
    );
  }
  if (item.kind === 'gpu') {
    return (
      [
        fields.gputype,
        fields.pci && `pci=${fields.pci}`,
        fields.id && `id=${fields.id}`,
        fields.vendorid &&
          `vendor=${fields.vendorid}${fields.productid ? `:${fields.productid}` : ''}`,
        fields.productid && `product=${fields.productid}`,
      ]
        .filter(Boolean)
        .join(' · ') || '—'
    );
  }
  if (item.kind === 'proxy') {
    const listen = composeProxyAddress(fields.listenType, fields.listenAddr, fields.listenPort);
    const connect = composeProxyAddress(fields.connectType, fields.connectAddr, fields.connectPort);
    return `${fields.bind ?? 'host'} · ${listen || '?'} → ${connect || '?'}`;
  }
  const detail = Object.entries(fields)
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}=${value}`)
    .join(' · ');
  return detail ? `${item.deviceType} · ${detail}` : item.deviceType;
}

export function dedupeDeviceName(base: string, existingNames: string[]): string {
  const taken = new Set(existingNames);
  let index = 1;
  while (taken.has(`${base}-${index}`)) index += 1;
  return `${base}-${index}`;
}
