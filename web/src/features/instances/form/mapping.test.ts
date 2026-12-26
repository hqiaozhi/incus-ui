import type { LxdInstance } from '@/shared/types/instance';

import { payloadToYaml } from '@/features/configForm/mapping';
import { yamlToObject } from '@/features/configForm/yaml';

import {
  buildInstanceCreatePayload,
  buildInstanceUpdatePayload,
  createInstanceFormState,
  normalizeInstanceYamlPayload,
} from './mapping';

const sampleInstance: LxdInstance = {
  name: 'web-01',
  description: 'web server',
  type: 'container',
  architecture: 'x86_64',
  ephemeral: false,
  stateful: false,
  status: 'Running',
  project: 'default',
  location: 'node1',
  created_at: '2026-01-01T00:00:00Z',
  last_used_at: '1970-01-01T00:00:00Z',
  profiles: ['default', 'web'],
  config: {
    'limits.cpu': '2',
    'security.nesting': 'true',
    'cloud-init.ssh-keys.deploy': 'ubuntu:ssh-ed25519 AAAA',
    'user.app': 'web',
    'custom.key': 'custom',
    'volatile.uuid': 'abc',
  },
  expanded_config: {},
  devices: {
    eth0: { type: 'nic', network: 'incusbr0', 'ipv4.address': '10.0.0.5' },
    data: { type: 'disk', pool: 'default', source: 'vol', path: '/data' },
    custom: { type: 'usb', vendorid: '1234', required: 'false' },
  } as never,
  expanded_devices: {},
  snapshots: null,
  etag: 'etag-1',
};

describe('instance form mapping', () => {
  it('parses instance config, ssh keys, user keys, extra keys and devices', () => {
    const state = createInstanceFormState(sampleInstance);
    expect(state.values.name).toBe('web-01');
    expect(state.values.description).toBe('web server');
    expect(state.values.type).toBe('container');
    expect(state.values.profiles).toEqual(['default', 'web']);
    expect(state.values.fields.limitsCpu).toBe('2');
    expect(state.values.fields.securityNesting).toBe('true');
    expect(state.values.sshKeys).toMatchObject([
      { name: 'deploy', user: 'ubuntu', fingerprint: 'ssh-ed25519 AAAA' },
    ]);
    expect(state.values.userKeys).toMatchObject([{ key: 'app', value: 'web' }]);
    expect(state.extraConfig).toEqual({ 'custom.key': 'custom', 'volatile.uuid': 'abc' });
    expect(state.devices.map((device) => [device.name, device.kind])).toEqual([
      ['eth0', 'nic'],
      ['data', 'disk'],
      ['custom', 'other'],
    ]);
  });

  it('builds update payload preserving unhandled keys and devices', () => {
    const state = createInstanceFormState(sampleInstance);
    state.values.description = '  new description  ';
    state.values.fields.limitsCpu = '4';
    const payload = buildInstanceUpdatePayload(
      state.values,
      state.devices,
      state.extraConfig,
      sampleInstance,
    );
    expect(payload.name).toBe('web-01');
    expect(payload.description).toBe('new description');
    expect(payload.profiles).toEqual(['default', 'web']);
    expect(payload.ephemeral).toBe(false);
    expect(payload.stateful).toBe(false);
    expect(payload.architecture).toBe('x86_64');
    expect(payload.etag).toBeUndefined();
    expect(payload.config).toMatchObject({
      'limits.cpu': '4',
      'security.nesting': 'true',
      'user.app': 'web',
      'custom.key': 'custom',
      'volatile.uuid': 'abc',
    });
    expect(payload.devices.eth0).toMatchObject({
      type: 'nic',
      network: 'incusbr0',
      'ipv4.address': '10.0.0.5',
    });
    expect(payload.devices.custom).toEqual({
      type: 'usb',
      vendorid: '1234',
      required: 'false',
    });
  });

  it('builds create payload with image source and config', () => {
    const state = createInstanceFormState();
    state.values.name = ' demo ';
    state.values.image = 'fingerprint-1';
    state.values.type = 'virtual-machine';
    state.values.fields.limitsCpu = '1';
    const payload = buildInstanceCreatePayload(state.values, [], { extra: 'kept' });
    expect(payload).toMatchObject({
      name: 'demo',
      type: 'virtual-machine',
      profiles: [],
      source: { type: 'image', fingerprint: 'fingerprint-1' },
      config: { extra: 'kept' },
      devices: {},
    });
  });

  it('normalizes YAML payloads for create and edit', () => {
    const created = normalizeInstanceYamlPayload(
      {
        name: ' yaml-inst ',
        config: { 'limits.cpu': '2' },
        state: { status: 'Running' },
        etag: 'stale',
      },
      { mode: 'create', imageFingerprint: 'fp-yaml' },
    );
    expect(created.name).toBe('yaml-inst');
    expect(created.type).toBe('container');
    expect(created.description).toBe('');
    expect(created.profiles).toEqual([]);
    expect(created.source).toEqual({ type: 'image', fingerprint: 'fp-yaml' });
    expect(created.etag).toBeUndefined();
    expect(created.state).toBeUndefined();
    expect(created.config).toEqual({ 'limits.cpu': '2' });
    expect(created.devices).toEqual({});

    const edited = normalizeInstanceYamlPayload(
      { config: { 'limits.memory': '512MB' } },
      { mode: 'edit', instance: sampleInstance },
    );
    expect(edited.name).toBe('web-01');
    expect(edited.type).toBe('container');
    expect(edited.profiles).toEqual(['default', 'web']);
    expect(edited.source).toBeUndefined();
    expect(edited.ephemeral).toBe(false);
    expect(edited.architecture).toBe('x86_64');
  });

  it('exports editable YAML and parses it back', () => {
    const state = createInstanceFormState(sampleInstance);
    const payload = buildInstanceUpdatePayload(
      state.values,
      state.devices,
      state.extraConfig,
      sampleInstance,
    );
    const yaml = payloadToYaml(payload);
    expect(yaml).not.toContain('etag');
    const parsed = yamlToObject(yaml);
    expect(parsed.name).toBe('web-01');
    expect(parsed.config).toMatchObject({ 'limits.cpu': '2', 'custom.key': 'custom' });
    expect(parsed.devices).toMatchObject({ eth0: { type: 'nic', network: 'incusbr0' } });
  });
});
