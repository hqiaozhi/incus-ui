import type { ProfileSectionId } from './types';

export interface SelectOption {
  value: string;
  label?: string;
  labelKey?: string;
}

export type FieldControl =
  | { kind: 'text'; inputType?: 'number' }
  | { kind: 'select'; options: SelectOption[] }
  | { kind: 'autocomplete'; options: SelectOption[] }
  | { kind: 'textarea'; rows?: number; mono?: boolean };

export interface ConfigFieldDef {
  name: string;
  key: string;
  section: ProfileSectionId;
  control: FieldControl;
  hasPlaceholder?: boolean;
  hasHint?: boolean;
}

export interface ConfigSectionDef {
  id: ProfileSectionId;
  labelKey: string;
  fields: ConfigFieldDef[];
}

const INHERIT: SelectOption = { value: '', labelKey: 'profileForm.common.inherit' };

export const YES_NO_OPTIONS: SelectOption[] = [
  INHERIT,
  { value: 'true', labelKey: 'profileForm.common.yes' },
  { value: 'false', labelKey: 'profileForm.common.no' },
];

export const ALLOW_DENY_OPTIONS: SelectOption[] = [
  INHERIT,
  { value: 'true', labelKey: 'profileForm.common.allow' },
  { value: 'false', labelKey: 'profileForm.common.deny' },
];

export const ENABLED_DISABLED_OPTIONS: SelectOption[] = [
  INHERIT,
  { value: 'true', labelKey: 'profileForm.common.enabled' },
  { value: 'false', labelKey: 'profileForm.common.disabled' },
];

export const ACL_ACTION_OPTIONS: SelectOption[] = [
  INHERIT,
  { value: 'allow', labelKey: 'profileForm.common.allow' },
  { value: 'deny', labelKey: 'profileForm.common.deny' },
];

export const DISK_PRIORITY_OPTIONS: SelectOption[] = [
  INHERIT,
  ...Array.from({ length: 11 }, (_, index) => ({ value: String(index), label: String(index) })),
];

export const BOOT_MODE_OPTIONS: SelectOption[] = [
  INHERIT,
  { value: 'uefi-secureboot', label: 'UEFI (secureboot)' },
  { value: 'uefi-nosecureboot', label: 'UEFI (no secureboot)' },
  { value: 'bios', label: 'BIOS' },
];

export const EVACUATE_OPTIONS: SelectOption[] = [
  INHERIT,
  { value: 'auto', label: 'auto' },
  { value: 'live-migrate', label: 'live-migrate' },
  { value: 'migrate', label: 'migrate' },
  { value: 'stop', label: 'stop' },
];

export const SCHEDULE_OPTIONS: SelectOption[] = [
  { value: '* * * * *', labelKey: 'profileForm.schedule.everyMinute' },
  { value: '@hourly', labelKey: 'profileForm.schedule.hourly' },
  { value: '@daily', labelKey: 'profileForm.schedule.daily' },
  { value: '@midnight', labelKey: 'profileForm.schedule.midnight' },
  { value: '@weekly', labelKey: 'profileForm.schedule.weekly' },
  { value: '@monthly', labelKey: 'profileForm.schedule.monthly' },
  { value: '@annually', labelKey: 'profileForm.schedule.annually' },
  { value: '@yearly', labelKey: 'profileForm.schedule.yearly' },
];

export const CONFIG_SECTIONS: ConfigSectionDef[] = [
  {
    id: 'limits',
    labelKey: 'profileForm.menu.limits',
    fields: [
      {
        name: 'limitsCpu',
        key: 'limits.cpu',
        section: 'limits',
        control: { kind: 'text' },
        hasPlaceholder: true,
        hasHint: true,
      },
      {
        name: 'limitsMemory',
        key: 'limits.memory',
        section: 'limits',
        control: { kind: 'text' },
        hasPlaceholder: true,
      },
      {
        name: 'limitsMemorySwap',
        key: 'limits.memory.swap',
        section: 'limits',
        control: { kind: 'select', options: ALLOW_DENY_OPTIONS },
      },
      {
        name: 'limitsDiskPriority',
        key: 'limits.disk.priority',
        section: 'limits',
        control: { kind: 'select', options: DISK_PRIORITY_OPTIONS },
      },
      {
        name: 'limitsProcesses',
        key: 'limits.processes',
        section: 'limits',
        control: { kind: 'text', inputType: 'number' },
        hasPlaceholder: true,
      },
    ],
  },
  {
    id: 'security',
    labelKey: 'profileForm.menu.security',
    fields: [
      {
        name: 'securityProtectionDelete',
        key: 'security.protection.delete',
        section: 'security',
        control: { kind: 'select', options: YES_NO_OPTIONS },
      },
      {
        name: 'securityPrivileged',
        key: 'security.privileged',
        section: 'security',
        control: { kind: 'select', options: ALLOW_DENY_OPTIONS },
      },
      {
        name: 'securityNesting',
        key: 'security.nesting',
        section: 'security',
        control: { kind: 'select', options: ALLOW_DENY_OPTIONS },
      },
      {
        name: 'securityProtectionShift',
        key: 'security.protection.shift',
        section: 'security',
        control: { kind: 'select', options: YES_NO_OPTIONS },
      },
      {
        name: 'securityIdmapBase',
        key: 'security.idmap.base',
        section: 'security',
        control: { kind: 'text' },
        hasPlaceholder: true,
      },
      {
        name: 'securityIdmapSize',
        key: 'security.idmap.size',
        section: 'security',
        control: { kind: 'text', inputType: 'number' },
      },
      {
        name: 'securityIdmapIsolated',
        key: 'security.idmap.isolated',
        section: 'security',
        control: { kind: 'select', options: YES_NO_OPTIONS },
      },
      {
        name: 'securityDevlxd',
        key: 'security.devlxd',
        section: 'security',
        control: { kind: 'select', options: YES_NO_OPTIONS },
      },
      {
        name: 'securityDevlxdImages',
        key: 'security.devlxd.images',
        section: 'security',
        control: { kind: 'select', options: YES_NO_OPTIONS },
      },
      {
        name: 'securitySecureboot',
        key: 'security.secureboot',
        section: 'security',
        control: { kind: 'select', options: ENABLED_DISABLED_OPTIONS },
      },
      {
        name: 'securityCsm',
        key: 'security.csm',
        section: 'security',
        control: { kind: 'select', options: ENABLED_DISABLED_OPTIONS },
      },
    ],
  },
  {
    id: 'snapshots',
    labelKey: 'profileForm.menu.snapshots',
    fields: [
      {
        name: 'snapshotsPattern',
        key: 'snapshots.pattern',
        section: 'snapshots',
        control: { kind: 'text' },
        hasPlaceholder: true,
      },
      {
        name: 'snapshotsExpiry',
        key: 'snapshots.expiry',
        section: 'snapshots',
        control: { kind: 'text' },
        hasPlaceholder: true,
      },
      {
        name: 'snapshotsScheduleStopped',
        key: 'snapshots.schedule.stopped',
        section: 'snapshots',
        control: { kind: 'select', options: YES_NO_OPTIONS },
      },
      {
        name: 'snapshotsSchedule',
        key: 'snapshots.schedule',
        section: 'snapshots',
        control: { kind: 'autocomplete', options: SCHEDULE_OPTIONS },
        hasPlaceholder: true,
        hasHint: true,
      },
    ],
  },
  {
    id: 'migration',
    labelKey: 'profileForm.menu.migration',
    fields: [
      {
        name: 'migrationStateful',
        key: 'migration.stateful',
        section: 'migration',
        control: { kind: 'select', options: ALLOW_DENY_OPTIONS },
      },
      {
        name: 'clusterEvacuate',
        key: 'cluster.evacuate',
        section: 'migration',
        control: { kind: 'select', options: EVACUATE_OPTIONS },
      },
    ],
  },
  {
    id: 'boot',
    labelKey: 'profileForm.menu.boot',
    fields: [
      {
        name: 'bootAutostart',
        key: 'boot.autostart',
        section: 'boot',
        control: { kind: 'select', options: YES_NO_OPTIONS },
      },
      {
        name: 'bootAutostartDelay',
        key: 'boot.autostart.delay',
        section: 'boot',
        control: { kind: 'text', inputType: 'number' },
      },
      {
        name: 'bootAutostartPriority',
        key: 'boot.autostart.priority',
        section: 'boot',
        control: { kind: 'text', inputType: 'number' },
      },
      {
        name: 'bootHostShutdownTimeout',
        key: 'boot.host_shutdown_timeout',
        section: 'boot',
        control: { kind: 'text', inputType: 'number' },
      },
      {
        name: 'bootMode',
        key: 'boot.mode',
        section: 'boot',
        control: { kind: 'select', options: BOOT_MODE_OPTIONS },
      },
      {
        name: 'bootStopPriority',
        key: 'boot.stop.priority',
        section: 'boot',
        control: { kind: 'text', inputType: 'number' },
      },
    ],
  },
  {
    id: 'cloudInit',
    labelKey: 'profileForm.menu.cloudInit',
    fields: [
      {
        name: 'cloudInitNetworkConfig',
        key: 'cloud-init.network-config',
        section: 'cloudInit',
        control: { kind: 'textarea', rows: 8, mono: true },
        hasPlaceholder: true,
      },
      {
        name: 'cloudInitUserData',
        key: 'cloud-init.user-data',
        section: 'cloudInit',
        control: { kind: 'textarea', rows: 10, mono: true },
        hasPlaceholder: true,
      },
      {
        name: 'cloudInitVendorData',
        key: 'cloud-init.vendor-data',
        section: 'cloudInit',
        control: { kind: 'textarea', rows: 8, mono: true },
        hasPlaceholder: true,
      },
    ],
  },
];

export const ALL_CONFIG_FIELDS: ConfigFieldDef[] = CONFIG_SECTIONS.flatMap(
  (section) => section.fields,
);

export const CONFIG_FIELD_BY_KEY = new Map(ALL_CONFIG_FIELDS.map((field) => [field.key, field]));

export const CONFIG_SECTION_BY_ID = new Map(
  CONFIG_SECTIONS.map((section) => [section.id, section]),
);
