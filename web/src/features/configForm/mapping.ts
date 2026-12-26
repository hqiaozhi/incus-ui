import { buildDevicesRecord, parseDevices } from './devices';
import { nextFormId } from './ids';
import { ALL_CONFIG_FIELDS } from './options';
import type { ConfigDeviceFormItem, ConfigFormValues, ConfigPayload, ConfigSource } from './types';
import { objectToYaml } from './yaml';

export const FIELD_NAME_BY_CONFIG_KEY: Record<string, string> = Object.fromEntries(
  ALL_CONFIG_FIELDS.map((field) => [field.key, field.name]),
);

const CONFIG_KEY_BY_FIELD_NAME: Record<string, string> = Object.fromEntries(
  ALL_CONFIG_FIELDS.map((field) => [field.name, field.key]),
);

const SSH_KEY_PREFIX = 'cloud-init.ssh-keys.';
const USER_KEY_PREFIX = 'user.';
const READONLY_PAYLOAD_KEYS = ['etag', 'used_by', 'access_entitlements'];

export interface ConfigFormState {
  values: ConfigFormValues;
  extraConfig: Record<string, string>;
  devices: ConfigDeviceFormItem[];
}

export function createEmptyFormValues(): ConfigFormValues {
  const fields: Record<string, string> = {};
  for (const field of ALL_CONFIG_FIELDS) fields[field.name] = '';
  return { name: '', description: '', fields, sshKeys: [], userKeys: [] };
}

export function createConfigFormState(source?: ConfigSource): ConfigFormState {
  const values = createEmptyFormValues();
  const extraConfig: Record<string, string> = {};
  if (!source) return { values, extraConfig, devices: [] };

  values.name = source.name;
  values.description = source.description ?? '';

  for (const [key, rawValue] of Object.entries(source.config ?? {})) {
    const value = rawValue ?? '';
    const fieldName = FIELD_NAME_BY_CONFIG_KEY[key];
    if (fieldName) {
      values.fields[fieldName] = value;
      continue;
    }
    if (key.startsWith(SSH_KEY_PREFIX)) {
      const name = key.slice(SSH_KEY_PREFIX.length);
      const separator = value.indexOf(':');
      values.sshKeys.push({
        id: nextFormId('ssh'),
        name,
        user: separator >= 0 ? value.slice(0, separator) : '',
        fingerprint: separator >= 0 ? value.slice(separator + 1) : value,
      });
      continue;
    }
    if (key.startsWith(USER_KEY_PREFIX)) {
      values.userKeys.push({
        id: nextFormId('user'),
        key: key.slice(USER_KEY_PREFIX.length),
        value,
      });
      continue;
    }
    extraConfig[key] = value;
  }

  return { values, extraConfig, devices: parseDevices(source.devices) };
}

export function buildConfig(
  values: ConfigFormValues,
  extraConfig: Record<string, string>,
): Record<string, string> {
  const config: Record<string, string> = { ...extraConfig };

  for (const [name, rawValue] of Object.entries(values.fields ?? {})) {
    const key = CONFIG_KEY_BY_FIELD_NAME[name];
    const value = typeof rawValue === 'string' ? rawValue.trim() : '';
    if (key && value) config[key] = value;
  }

  for (const item of values.sshKeys ?? []) {
    const name = item.name.trim();
    const fingerprint = item.fingerprint.trim();
    if (!name || !fingerprint) continue;
    config[`${SSH_KEY_PREFIX}${name}`] = `${item.user.trim() || 'nouser'}:${fingerprint}`;
  }

  for (const item of values.userKeys ?? []) {
    const key = item.key.trim();
    if (!key || !item.value.trim()) continue;
    config[`${USER_KEY_PREFIX}${key}`] = item.value;
  }

  return config;
}

export function buildEntityPayload(
  values: ConfigFormValues,
  devices: ConfigDeviceFormItem[],
  extraConfig: Record<string, string>,
  extraTopLevel: Record<string, unknown> = {},
): ConfigPayload {
  return {
    ...extraTopLevel,
    name: values.name.trim(),
    description: values.description.trim(),
    config: buildConfig(values, extraConfig),
    devices: buildDevicesRecord(devices),
  };
}

export function payloadToYaml(payload: ConfigPayload | Record<string, unknown>): string {
  const clean: Record<string, unknown> = { ...payload };
  for (const key of READONLY_PAYLOAD_KEYS) delete clean[key];
  return objectToYaml(clean);
}

export type UserKeyError = 'whitespace' | 'equals' | 'prefix' | 'duplicate';

export function validateUserKey(
  key: string,
  allKeys: string[],
  index: number,
): UserKeyError | null {
  const trimmed = key.trim();
  if (!trimmed) return null;
  if (/\s/.test(trimmed)) return 'whitespace';
  if (trimmed.includes('=')) return 'equals';
  if (trimmed.startsWith(USER_KEY_PREFIX)) return 'prefix';
  const duplicated = allKeys.some(
    (other, otherIndex) => otherIndex !== index && other.trim() === trimmed,
  );
  return duplicated ? 'duplicate' : null;
}
