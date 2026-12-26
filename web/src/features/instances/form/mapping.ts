import { buildEntityPayload, createConfigFormState } from '@/features/configForm/mapping';
import type {
  ConfigDeviceFormItem,
  ConfigFormValues,
  ConfigPayload,
} from '@/features/configForm/types';
import type { LxdInstance } from '@/shared/types/instance';

export type InstanceType = 'container' | 'virtual-machine';

export interface InstanceFormValues extends ConfigFormValues {
  type: InstanceType;
  profiles: string[];
  image?: string;
  startAfter?: boolean;
}

export interface InstancePayload extends ConfigPayload {
  type: InstanceType;
  profiles: string[];
  source?: { type: 'image'; fingerprint: string };
  ephemeral?: boolean;
  stateful?: boolean;
  architecture?: string;
}

const READONLY_TOP_LEVEL_KEYS = [
  'etag',
  'used_by',
  'access_entitlements',
  'state',
  'snapshots',
  'backups',
  'expanded_config',
  'expanded_devices',
  'created_at',
  'last_used_at',
  'location',
  'project',
  'status',
  'restore',
];

export function createInstanceFormState(instance?: LxdInstance) {
  const base = createConfigFormState(instance);
  const values: InstanceFormValues = {
    ...base.values,
    type: instance?.type ?? 'container',
    profiles: instance?.profiles ?? [],
    image: undefined,
    startAfter: true,
  };
  return { values, extraConfig: base.extraConfig, devices: base.devices };
}

export function buildInstanceCreatePayload(
  values: InstanceFormValues,
  devices: ConfigDeviceFormItem[],
  extraConfig: Record<string, string>,
): InstancePayload {
  return buildEntityPayload(values, devices, extraConfig, {
    type: values.type,
    profiles: values.profiles,
    source: { type: 'image', fingerprint: values.image ?? '' },
  }) as InstancePayload;
}

export function buildInstanceUpdatePayload(
  values: InstanceFormValues,
  devices: ConfigDeviceFormItem[],
  extraConfig: Record<string, string>,
  instance: LxdInstance,
): InstancePayload {
  return buildEntityPayload(values, devices, extraConfig, {
    type: values.type,
    profiles: values.profiles,
    ephemeral: instance.ephemeral,
    stateful: instance.stateful,
    architecture: instance.architecture,
  }) as InstancePayload;
}

interface NormalizeYamlOptions {
  mode: 'create' | 'edit';
  instance?: LxdInstance;
  imageFingerprint?: string;
}

export function normalizeInstanceYamlPayload(
  parsed: Record<string, unknown>,
  options: NormalizeYamlOptions,
): InstancePayload {
  const payload: Record<string, unknown> = { ...parsed };
  for (const key of READONLY_TOP_LEVEL_KEYS) delete payload[key];

  const rawName = typeof payload.name === 'string' ? payload.name.trim() : '';
  payload.name = rawName || options.instance?.name || '';
  payload.description =
    typeof payload.description === 'string'
      ? payload.description
      : payload.description
        ? String(payload.description)
        : (options.instance?.description ?? '');

  if (!payload.config || typeof payload.config !== 'object' || Array.isArray(payload.config)) {
    payload.config = {};
  }
  if (!payload.devices || typeof payload.devices !== 'object' || Array.isArray(payload.devices)) {
    payload.devices = {};
  }
  if (!Array.isArray(payload.profiles)) {
    payload.profiles = options.instance?.profiles ?? [];
  }
  if (payload.type !== 'container' && payload.type !== 'virtual-machine') {
    payload.type = options.mode === 'edit' ? (options.instance?.type ?? 'container') : 'container';
  }

  if (options.mode === 'create') {
    const source = payload.source as { type?: string; fingerprint?: string } | undefined;
    if (!source || typeof source !== 'object' || !source.fingerprint) {
      if (options.imageFingerprint) {
        payload.source = { type: 'image', fingerprint: options.imageFingerprint };
      }
    }
  } else if (options.instance) {
    delete payload.source;
    payload.ephemeral ??= options.instance.ephemeral;
    payload.stateful ??= options.instance.stateful;
    payload.architecture ??= options.instance.architecture;
  }

  return payload as unknown as InstancePayload;
}
