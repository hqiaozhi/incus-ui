export type ProfileSectionId =
  | 'main'
  | 'disk'
  | 'network'
  | 'gpu'
  | 'proxy'
  | 'other'
  | 'limits'
  | 'security'
  | 'snapshots'
  | 'migration'
  | 'boot'
  | 'cloudInit'
  | 'yaml';

export type DeviceKind = 'disk' | 'nic' | 'gpu' | 'proxy' | 'other';

export interface SshKeyItem {
  id: string;
  name: string;
  user: string;
  fingerprint: string;
}

export interface UserKeyItem {
  id: string;
  key: string;
  value: string;
}

export interface ProfileFormValues {
  name: string;
  description: string;
  fields: Record<string, string>;
  sshKeys: SshKeyItem[];
  userKeys: UserKeyItem[];
}

export interface ProfileDeviceFormItem {
  id: string;
  name: string;
  originalName?: string;
  kind: DeviceKind;
  deviceType: string;
  bare: Record<string, string>;
  fields: Record<string, string>;
}

export interface ProfilePayload {
  name: string;
  description: string;
  config: Record<string, string>;
  devices: Record<string, Record<string, string>>;
  etag?: string;
  [key: string]: unknown;
}
