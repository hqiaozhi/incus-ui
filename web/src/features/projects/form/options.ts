export type ProjectSectionId =
  | 'main'
  | 'limits'
  | 'restrictionInstance'
  | 'restrictionDevices'
  | 'restrictionNetwork'
  | 'restrictionCluster'
  | 'restrictionImages';

export type ProjectFieldKind =
  'text' | 'number' | 'textarea' | 'allowBlock' | 'allowBlockManaged' | 'allowIsolatedUnprivileged';

export interface ProjectFieldDef {
  key: string;
  section: Exclude<ProjectSectionId, 'main'>;
  labelKey: string;
  kind: ProjectFieldKind;
}

export const PROJECT_FIELDS: ProjectFieldDef[] = [
  {
    key: 'limits.instances',
    section: 'limits',
    labelKey: 'projectForm.fields.limitsInstances',
    kind: 'number',
  },
  {
    key: 'limits.containers',
    section: 'limits',
    labelKey: 'projectForm.fields.limitsContainers',
    kind: 'number',
  },
  {
    key: 'limits.virtual-machines',
    section: 'limits',
    labelKey: 'projectForm.fields.limitsVirtualMachines',
    kind: 'number',
  },
  {
    key: 'limits.disk',
    section: 'limits',
    labelKey: 'projectForm.fields.limitsDisk',
    kind: 'text',
  },
  {
    key: 'limits.networks',
    section: 'limits',
    labelKey: 'projectForm.fields.limitsNetworks',
    kind: 'number',
  },
  {
    key: 'limits.cpu',
    section: 'limits',
    labelKey: 'projectForm.fields.limitsCpu',
    kind: 'number',
  },
  {
    key: 'limits.memory',
    section: 'limits',
    labelKey: 'projectForm.fields.limitsMemory',
    kind: 'text',
  },
  {
    key: 'limits.processes',
    section: 'limits',
    labelKey: 'projectForm.fields.limitsProcesses',
    kind: 'number',
  },

  {
    key: 'restricted.backups',
    section: 'restrictionInstance',
    labelKey: 'projectForm.fields.restrictedBackups',
    kind: 'allowBlock',
  },
  {
    key: 'restricted.snapshots',
    section: 'restrictionInstance',
    labelKey: 'projectForm.fields.restrictedSnapshots',
    kind: 'allowBlock',
  },
  {
    key: 'restricted.virtual-machines.lowlevel',
    section: 'restrictionInstance',
    labelKey: 'projectForm.fields.restrictedVmLowLevel',
    kind: 'allowBlock',
  },
  {
    key: 'restricted.containers.lowlevel',
    section: 'restrictionInstance',
    labelKey: 'projectForm.fields.restrictedContainerLowLevel',
    kind: 'allowBlock',
  },
  {
    key: 'restricted.containers.nesting',
    section: 'restrictionInstance',
    labelKey: 'projectForm.fields.restrictedContainerNesting',
    kind: 'allowBlock',
  },
  {
    key: 'restricted.containers.privilege',
    section: 'restrictionInstance',
    labelKey: 'projectForm.fields.restrictedContainerPrivilege',
    kind: 'allowIsolatedUnprivileged',
  },
  {
    key: 'restricted.containers.interception',
    section: 'restrictionInstance',
    labelKey: 'projectForm.fields.restrictedContainerInterception',
    kind: 'allowBlock',
  },
  {
    key: 'restricted.idmap.uid',
    section: 'restrictionInstance',
    labelKey: 'projectForm.fields.restrictedIdmapUid',
    kind: 'text',
  },
  {
    key: 'restricted.idmap.gid',
    section: 'restrictionInstance',
    labelKey: 'projectForm.fields.restrictedIdmapGid',
    kind: 'text',
  },

  {
    key: 'restricted.devices.disk',
    section: 'restrictionDevices',
    labelKey: 'projectForm.fields.restrictedDevicesDisk',
    kind: 'allowBlock',
  },
  {
    key: 'restricted.devices.disk.paths',
    section: 'restrictionDevices',
    labelKey: 'projectForm.fields.restrictedDevicesDiskPaths',
    kind: 'text',
  },
  {
    key: 'restricted.devices.gpu',
    section: 'restrictionDevices',
    labelKey: 'projectForm.fields.restrictedDevicesGpu',
    kind: 'allowBlock',
  },
  {
    key: 'restricted.devices.infiniband',
    section: 'restrictionDevices',
    labelKey: 'projectForm.fields.restrictedDevicesInfiniband',
    kind: 'allowBlock',
  },
  {
    key: 'restricted.devices.nic',
    section: 'restrictionDevices',
    labelKey: 'projectForm.fields.restrictedDevicesNic',
    kind: 'allowBlockManaged',
  },
  {
    key: 'restricted.devices.pci',
    section: 'restrictionDevices',
    labelKey: 'projectForm.fields.restrictedDevicesPci',
    kind: 'allowBlock',
  },
  {
    key: 'restricted.devices.unix-block',
    section: 'restrictionDevices',
    labelKey: 'projectForm.fields.restrictedDevicesUnixBlock',
    kind: 'allowBlock',
  },
  {
    key: 'restricted.devices.unix-char',
    section: 'restrictionDevices',
    labelKey: 'projectForm.fields.restrictedDevicesUnixChar',
    kind: 'allowBlock',
  },
  {
    key: 'restricted.devices.unix-hotplug',
    section: 'restrictionDevices',
    labelKey: 'projectForm.fields.restrictedDevicesUnixHotplug',
    kind: 'allowBlock',
  },
  {
    key: 'restricted.devices.usb',
    section: 'restrictionDevices',
    labelKey: 'projectForm.fields.restrictedDevicesUsb',
    kind: 'allowBlock',
  },

  {
    key: 'restricted.networks.access',
    section: 'restrictionNetwork',
    labelKey: 'projectForm.fields.restrictedNetworksAccess',
    kind: 'textarea',
  },
  {
    key: 'restricted.networks.subnets',
    section: 'restrictionNetwork',
    labelKey: 'projectForm.fields.restrictedNetworksSubnets',
    kind: 'textarea',
  },
  {
    key: 'restricted.networks.uplinks',
    section: 'restrictionNetwork',
    labelKey: 'projectForm.fields.restrictedNetworksUplinks',
    kind: 'textarea',
  },
  {
    key: 'restricted.networks.zones',
    section: 'restrictionNetwork',
    labelKey: 'projectForm.fields.restrictedNetworksZones',
    kind: 'textarea',
  },

  {
    key: 'restricted.cluster.groups',
    section: 'restrictionCluster',
    labelKey: 'projectForm.fields.restrictedClusterGroups',
    kind: 'text',
  },
  {
    key: 'restricted.cluster.target',
    section: 'restrictionCluster',
    labelKey: 'projectForm.fields.restrictedClusterTarget',
    kind: 'allowBlock',
  },

  {
    key: 'restricted.registries',
    section: 'restrictionImages',
    labelKey: 'projectForm.fields.restrictedRegistries',
    kind: 'textarea',
  },
];

export const PROJECT_FEATURES = [
  { key: 'features.images', labelKey: 'projects.featureImages', defaultEnabled: true },
  { key: 'features.profiles', labelKey: 'projects.featureProfiles', defaultEnabled: true },
  { key: 'features.networks', labelKey: 'projects.featureNetworks', defaultEnabled: false },
  {
    key: 'features.networks.zones',
    labelKey: 'projectForm.featureNetworksZones',
    defaultEnabled: false,
  },
  {
    key: 'features.storage.buckets',
    labelKey: 'projectForm.featureStorageBuckets',
    defaultEnabled: true,
  },
  {
    key: 'features.storage.volumes',
    labelKey: 'projects.featureStorageVolumes',
    defaultEnabled: true,
  },
] as const;

export const PROJECT_SECTION_DEFS: {
  id: Exclude<ProjectSectionId, 'main'>;
  titleKey: string;
  restricted?: boolean;
}[] = [
  { id: 'limits', titleKey: 'projectForm.menu.limits' },
  { id: 'restrictionInstance', titleKey: 'projectForm.menu.restrictionInstance', restricted: true },
  { id: 'restrictionDevices', titleKey: 'projectForm.menu.restrictionDevices', restricted: true },
  { id: 'restrictionNetwork', titleKey: 'projectForm.menu.restrictionNetwork', restricted: true },
  { id: 'restrictionCluster', titleKey: 'projectForm.menu.restrictionCluster', restricted: true },
  { id: 'restrictionImages', titleKey: 'projectForm.menu.restrictionImages', restricted: true },
];

export const PROJECT_KNOWN_CONFIG_KEYS = new Set([
  'restricted',
  ...PROJECT_FEATURES.map((feature) => feature.key),
  ...PROJECT_FIELDS.map((field) => field.key),
]);

export function projectFieldsForSection(section: Exclude<ProjectSectionId, 'main'>) {
  return PROJECT_FIELDS.filter((field) => field.section === section);
}
