export const queryKeys = {
  auth: {
    me: ['auth', 'me'] as const,
  },
  users: {
    list: ['users', 'list'] as const,
  },
  system: {
    info: ['system', 'info'] as const,
  },
  settings: {
    backends: ['settings', 'backends'] as const,
    backendCertificates: (id: string) => ['settings', 'backends', id, 'certificates'] as const,
    images: ['settings', 'images'] as const,
    security: ['settings', 'security'] as const,
  },
  server: {
    info: ['incus', 'server'] as const,
    resources: ['incus', 'resources'] as const,
  },
  projects: {
    list: ['incus', 'projects', 'list'] as const,
    detail: (name: string) => ['incus', 'projects', 'detail', name] as const,
    state: (name: string) => ['incus', 'projects', 'state', name] as const,
  },
  instances: {
    list: (project: string) => ['incus', 'instances', 'list', project] as const,
    detail: (project: string, name: string) =>
      ['incus', 'instances', 'detail', project, name] as const,
    snapshots: (project: string, name: string) =>
      ['incus', 'instances', 'snapshots', project, name] as const,
    backups: (project: string, name: string) =>
      ['incus', 'instances', 'backups', project, name] as const,
    logs: (project: string, name: string) => ['incus', 'instances', 'logs', project, name] as const,
    log: (project: string, name: string, filename: string) =>
      ['incus', 'instances', 'logs', project, name, filename] as const,
  },
  profiles: {
    list: (project: string) => ['incus', 'profiles', 'list', project] as const,
    detail: (project: string, name: string) =>
      ['incus', 'profiles', 'detail', project, name] as const,
  },
  networks: {
    list: (project: string) => ['incus', 'networks', 'list', project] as const,
    detail: (project: string, name: string) =>
      ['incus', 'networks', 'detail', project, name] as const,
    state: (project: string, name: string) =>
      ['incus', 'networks', 'state', project, name] as const,
    forwards: (project: string, name: string) =>
      ['incus', 'networks', 'forwards', project, name] as const,
    leases: (project: string, name: string) =>
      ['incus', 'networks', 'leases', project, name] as const,
    acls: (project: string) => ['incus', 'networks', 'acls', project] as const,
    allocations: (project: string) => ['incus', 'networks', 'allocations', project] as const,
    zones: (project: string) => ['incus', 'networks', 'zones', project] as const,
    zoneRecords: (project: string, zone: string) =>
      ['incus', 'networks', 'zoneRecords', project, zone] as const,
    integrations: () => ['incus', 'networks', 'integrations'] as const,
  },
  storage: {
    pools: (project: string) => ['incus', 'storage', 'pools', project] as const,
    pool: (project: string, pool: string) => ['incus', 'storage', 'pool', project, pool] as const,
    poolResources: (project: string, pool: string) =>
      ['incus', 'storage', 'poolResources', project, pool] as const,
    volumes: (project: string, pool: string) =>
      ['incus', 'storage', 'volumes', project, pool] as const,
    volumeSnapshots: (project: string, pool: string, volume: string) =>
      ['incus', 'storage', 'volumeSnapshots', project, pool, volume] as const,
    buckets: (project: string) => ['incus', 'storage', 'buckets', project] as const,
    bucketKeys: (project: string, pool: string, bucket: string) =>
      ['incus', 'storage', 'bucketKeys', project, pool, bucket] as const,
  },
  cluster: {
    info: ['incus', 'cluster', 'info'] as const,
    members: ['incus', 'cluster', 'members'] as const,
    groups: ['incus', 'cluster', 'groups'] as const,
  },
  operations: {
    list: (project: string) => ['incus', 'operations', 'list', project] as const,
  },
  images: {
    list: (project: string) => ['incus', 'images', 'list', project] as const,
    aliases: (project: string) => ['incus', 'images', 'aliases', project] as const,
    isos: (project: string) => ['incus', 'images', 'isos', project] as const,
  },
  imageRegistries: {
    list: ['imageRegistries', 'list'] as const,
    images: (name: string, filters: { query?: string; arch?: string; type?: string }) =>
      ['imageRegistries', 'images', name, filters] as const,
  },
  warnings: {
    list: (project: string) => ['incus', 'warnings', 'list', project] as const,
  },
  certificates: {
    list: ['incus', 'certificates', 'list'] as const,
  },
};
