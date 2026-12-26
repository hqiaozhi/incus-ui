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
    backend: ['settings', 'backend'] as const,
  },
  server: {
    info: ['incus', 'server'] as const,
    resources: ['incus', 'resources'] as const,
  },
  projects: {
    list: ['incus', 'projects', 'list'] as const,
    detail: (name: string) => ['incus', 'projects', 'detail', name] as const,
  },
  instances: {
    list: (project: string) => ['incus', 'instances', 'list', project] as const,
    detail: (project: string, name: string) =>
      ['incus', 'instances', 'detail', project, name] as const,
    snapshots: (project: string, name: string) =>
      ['incus', 'instances', 'snapshots', project, name] as const,
  },
  profiles: {
    list: (project: string) => ['incus', 'profiles', 'list', project] as const,
    detail: (project: string, name: string) =>
      ['incus', 'profiles', 'detail', project, name] as const,
  },
  networks: {
    list: (project: string) => ['incus', 'networks', 'list', project] as const,
    acls: (project: string) => ['incus', 'networks', 'acls', project] as const,
    allocations: (project: string) => ['incus', 'networks', 'allocations', project] as const,
  },
  storage: {
    pools: (project: string) => ['incus', 'storage', 'pools', project] as const,
    pool: (project: string, pool: string) => ['incus', 'storage', 'pool', project, pool] as const,
    volumes: (project: string, pool: string) =>
      ['incus', 'storage', 'volumes', project, pool] as const,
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
  },
  warnings: {
    list: (project: string) => ['incus', 'warnings', 'list', project] as const,
  },
};
