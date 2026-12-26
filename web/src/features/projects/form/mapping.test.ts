import type { LxdProject } from '@/shared/types/project';

import { buildProjectConfig, createProjectFormState } from './mapping';

const sampleProject: LxdProject = {
  name: 'team-a',
  description: 'Team A',
  config: {
    restricted: 'true',
    'features.images': 'false',
    'features.profiles': 'true',
    'features.networks': 'true',
    'limits.instances': '10',
    'limits.cpu': '4',
    'restricted.backups': 'block',
    'restricted.containers.privilege': 'isolated',
    'restricted.devices.disk': 'allow',
    'restricted.networks.subnets': 'pool1/net1=10.0.0.0/24',
    'restricted.registries': 'registry.example.com',
    'user.note': 'keep-me',
    'replica.cluster': 'cluster-a',
  },
};

describe('project form mapping', () => {
  it('parses features, limits, restrictions and keeps extra keys', () => {
    const state = createProjectFormState(sampleProject);
    expect(state.values.name).toBe('team-a');
    expect(state.values.description).toBe('Team A');
    expect(state.values.restricted).toBe(true);
    expect(state.values.features['features.images']).toBe(false);
    expect(state.values.features['features.profiles']).toBe(true);
    expect(state.values.features['features.networks']).toBe(true);
    expect(state.values.features['features.networks.zones']).toBe(false);
    expect(state.values.features['features.storage.buckets']).toBe(true);
    expect(state.values.config['limits.instances']).toBe('10');
    expect(state.values.config['restricted.backups']).toBe('block');
    expect(state.values.config['restricted.containers.privilege']).toBe('isolated');
    expect(state.extraConfig).toEqual({
      'user.note': 'keep-me',
      'replica.cluster': 'cluster-a',
    });
  });

  it('uses sensible defaults for a new project', () => {
    const state = createProjectFormState();
    expect(state.values.features['features.images']).toBe(true);
    expect(state.values.features['features.profiles']).toBe(true);
    expect(state.values.features['features.networks']).toBe(false);
    expect(state.values.restricted).toBe(false);
    expect(state.extraConfig).toEqual({});
  });

  it('builds config preserving extras and trimming empty values', () => {
    const state = createProjectFormState(sampleProject);
    state.values.description = 'updated';
    state.values.features['features.networks'] = false;
    state.values.config['limits.cpu'] = ' 8 ';
    state.values.config['limits.memory'] = '  ';
    const config = buildProjectConfig(state.values, state.extraConfig);
    expect(config).toMatchObject({
      restricted: 'true',
      'features.images': 'false',
      'features.networks': 'false',
      'features.networks.zones': 'false',
      'limits.instances': '10',
      'limits.cpu': '8',
      'restricted.backups': 'block',
      'restricted.networks.subnets': 'pool1/net1=10.0.0.0/24',
      'user.note': 'keep-me',
      'replica.cluster': 'cluster-a',
    });
    expect(config['limits.memory']).toBeUndefined();
  });

  it('drops restriction keys when restriction mode is disabled', () => {
    const state = createProjectFormState(sampleProject);
    state.values.restricted = false;
    const config = buildProjectConfig(state.values, state.extraConfig);
    expect(config.restricted).toBe('false');
    expect(config['restricted.backups']).toBeUndefined();
    expect(config['restricted.devices.disk']).toBeUndefined();
    expect(config['restricted.registries']).toBeUndefined();
    expect(config['limits.instances']).toBe('10');
    expect(config['user.note']).toBe('keep-me');
  });
});
