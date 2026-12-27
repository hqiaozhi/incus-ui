import {
  buildConfig,
  buildEntityPayload,
  createConfigFormState,
  createEmptyFormValues,
  payloadToYaml,
  validateUserKey,
} from '@/features/configForm/mapping';
import type {
  ConfigDeviceFormItem,
  ConfigFormValues,
  ConfigPayload,
} from '@/features/configForm/types';
import type { LxdProfile } from '@/shared/types/profile';

const PROFILE_OWN_KEYS = new Set([
  'name',
  'description',
  'config',
  'devices',
  'used_by',
  'access_entitlements',
  'project',
]);

export { buildConfig, createEmptyFormValues, payloadToYaml, validateUserKey };

export const DEFAULT_PROFILE_FIELDS: Record<string, string> = {
  limitsCpu: '2',
  limitsMemory: '2GiB',
  bootAutostart: 'true',
  snapshotsPattern: 'snap-{{creation_date}}',
};

export function createProfileFormState(profile?: LxdProfile) {
  const state = createConfigFormState(profile);
  if (!profile) {
    state.values.fields = { ...state.values.fields, ...DEFAULT_PROFILE_FIELDS };
  }
  return state;
}

function getProfileTopLevelExtra(profile?: LxdProfile): Record<string, unknown> {
  if (!profile) return {};
  return Object.fromEntries(Object.entries(profile).filter(([key]) => !PROFILE_OWN_KEYS.has(key)));
}

export function buildProfilePayload(
  values: ConfigFormValues,
  devices: ConfigDeviceFormItem[],
  extraConfig: Record<string, string>,
  profile?: LxdProfile,
): ConfigPayload {
  return buildEntityPayload(values, devices, extraConfig, getProfileTopLevelExtra(profile));
}
