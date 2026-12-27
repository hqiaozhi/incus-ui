import type { LxdProfile } from '@/shared/types/profile';

import {
  buildDevicePayload,
  buildDevicesRecord,
  composeProxyAddress,
  dedupeDeviceName,
  parseDevices,
  parseProxyAddress,
} from '@/features/configForm/devices';
import { buildConfig, payloadToYaml, validateUserKey } from '@/features/configForm/mapping';
import type { ConfigDeviceFormItem } from '@/features/configForm/types';
import { yamlToObject } from '@/features/configForm/yaml';

import { buildProfilePayload, createProfileFormState } from './profileMapping';

const sampleProfile: LxdProfile = {
  name: 'web',
  description: 'web profile',
  config: {
    'limits.cpu': '2',
    'limits.memory': '1GiB',
    'security.nesting': 'true',
    'cloud-init.user-data': '#cloud-config\npackages: []',
    'cloud-init.ssh-keys.deploy': 'ubuntu:AA:BB',
    'user.sshkey': 'ssh-rsa AAA',
    'custom.key': 'custom',
  },
  devices: {
    root: { type: 'disk', path: '/', pool: 'default' },
    eth0: { type: 'nic', network: 'incusbr0', hwaddr: '00:11' },
    gpu0: { type: 'gpu', gputype: 'physical', pci: '0000:01:00.0', mode: '0666' },
    web: {
      type: 'proxy',
      bind: 'host',
      nat: 'true',
      listen: 'tcp:0.0.0.0:80',
      connect: 'tcp:127.0.0.1:8080',
    },
    usb0: { type: 'usb', vendorid: '1234', required: 'true' },
  } as unknown as LxdProfile['devices'],
  etag: 'etag-1',
  used_by: ['/1.0/instances/a'],
  access_entitlements: ['admin'],
};

describe('profile form config mapping', () => {
  it('presets sensible defaults for a new profile', () => {
    const state = createProfileFormState();
    expect(state.values.fields).toMatchObject({
      limitsCpu: '2',
      limitsMemory: '2GiB',
      bootAutostart: 'true',
      snapshotsPattern: 'snap-{{creation_date}}',
    });
    const payload = buildProfilePayload(state.values, state.devices, state.extraConfig);
    expect(payload.config).toMatchObject({
      'limits.cpu': '2',
      'limits.memory': '2GiB',
      'boot.autostart': 'true',
      'snapshots.pattern': 'snap-{{creation_date}}',
    });
  });

  it('parses profile config, ssh keys, user keys and devices', () => {
    const state = createProfileFormState(sampleProfile);
    expect(state.values.name).toBe('web');
    expect(state.values.fields.limitsCpu).toBe('2');
    expect(state.values.fields.securityNesting).toBe('true');
    expect(state.values.fields.cloudInitUserData).toBe('#cloud-config\npackages: []');
    expect(state.values.sshKeys).toMatchObject([
      { name: 'deploy', user: 'ubuntu', fingerprint: 'AA:BB' },
    ]);
    expect(state.values.userKeys).toMatchObject([{ key: 'sshkey', value: 'ssh-rsa AAA' }]);
    expect(state.extraConfig).toEqual({ 'custom.key': 'custom' });
    expect(state.devices.map((item) => [item.name, item.kind])).toEqual([
      ['root', 'disk'],
      ['eth0', 'nic'],
      ['gpu0', 'gpu'],
      ['web', 'proxy'],
      ['usb0', 'other'],
    ]);
    const proxy = state.devices.find((item) => item.kind === 'proxy');
    expect(proxy?.fields).toMatchObject({
      bind: 'host',
      nat: 'true',
      listenType: 'tcp',
      listenAddr: '0.0.0.0',
      listenPort: '80',
      connectType: 'tcp',
      connectAddr: '127.0.0.1',
      connectPort: '8080',
    });
  });

  it('round trips payload preserving unhandled config keys and etag', () => {
    const state = createProfileFormState(sampleProfile);
    const payload = buildProfilePayload(
      state.values,
      state.devices,
      state.extraConfig,
      sampleProfile,
    );
    expect(payload.etag).toBe('etag-1');
    expect(payload.used_by).toBeUndefined();
    expect(payload.access_entitlements).toBeUndefined();
    expect(payload.config).toMatchObject({
      'limits.cpu': '2',
      'limits.memory': '1GiB',
      'security.nesting': 'true',
      'cloud-init.user-data': '#cloud-config\npackages: []',
      'cloud-init.ssh-keys.deploy': 'ubuntu:AA:BB',
      'user.sshkey': 'ssh-rsa AAA',
      'custom.key': 'custom',
    });
    expect(payload.devices).toEqual({
      root: { type: 'disk', path: '/', pool: 'default' },
      eth0: { type: 'nic', network: 'incusbr0', hwaddr: '00:11' },
      gpu0: { type: 'gpu', gputype: 'physical', pci: '0000:01:00.0', mode: '0666' },
      web: {
        type: 'proxy',
        bind: 'host',
        nat: 'true',
        listen: 'tcp:0.0.0.0:80',
        connect: 'tcp:127.0.0.1:8080',
      },
      usb0: { type: 'usb', vendorid: '1234', required: 'true' },
    });
  });

  it('drops cleared config values and handles ssh/user key edge cases', () => {
    const state = createProfileFormState(sampleProfile);
    state.values.fields.securityNesting = '';
    state.values.sshKeys = [
      ...state.values.sshKeys,
      { id: 's2', name: 'empty', user: 'root', fingerprint: '' },
      { id: 's3', name: 'nouser', user: '', fingerprint: 'FF' },
    ];
    state.values.userKeys = [
      { id: 'u1', key: 'sshkey', value: 'ssh-rsa AAA' },
      { id: 'u2', key: 'empty', value: '  ' },
      { id: 'u3', key: 'extra', value: 'value' },
    ];
    const config = buildConfig(state.values, state.extraConfig);
    expect(config['security.nesting']).toBeUndefined();
    expect(config['cloud-init.ssh-keys.empty']).toBeUndefined();
    expect(config['cloud-init.ssh-keys.nouser']).toBe('nouser:FF');
    expect(config['user.sshkey']).toBe('ssh-rsa AAA');
    expect(config['user.empty']).toBeUndefined();
    expect(config['user.extra']).toBe('value');
    expect(config['custom.key']).toBe('custom');
  });

  it('validates user key names', () => {
    expect(validateUserKey('ok-key', ['ok-key'], 0)).toBeNull();
    expect(validateUserKey('has space', [], 0)).toBe('whitespace');
    expect(validateUserKey('a=b', [], 0)).toBe('equals');
    expect(validateUserKey('user.sshkey', [], 0)).toBe('prefix');
    expect(validateUserKey('dup', ['dup', 'dup'], 1)).toBe('duplicate');
    expect(validateUserKey('  ', [], 0)).toBeNull();
  });
});

describe('profile form devices', () => {
  it('builds nic with parent instead of network', () => {
    const payload = buildDevicePayload({
      id: '1',
      name: 'eth1',
      kind: 'nic',
      deviceType: 'nic',
      bare: { nictype: 'bridged' },
      fields: { network: 'incusbr0', parent: 'br0', 'ipv4.address': '10.0.0.5' },
    });
    expect(payload).toEqual({
      type: 'nic',
      nictype: 'bridged',
      parent: 'br0',
      'ipv4.address': '10.0.0.5',
    });
  });

  it('drops proxy nat for instance-bound proxy and composes unix sockets', () => {
    const item: ConfigDeviceFormItem = {
      id: 'p1',
      name: 'web',
      kind: 'proxy',
      deviceType: 'proxy',
      bare: { mode: 'tcp' },
      fields: {
        bind: 'instance',
        nat: 'true',
        listenType: 'unix',
        listenAddr: '/var/run/web.sock',
        listenPort: '',
        connectType: 'tcp',
        connectAddr: '127.0.0.1',
        connectPort: '8080',
      },
    };
    expect(buildDevicePayload(item)).toEqual({
      type: 'proxy',
      mode: 'tcp',
      bind: 'instance',
      listen: 'unix:/var/run/web.sock',
      connect: 'tcp:127.0.0.1:8080',
    });
  });

  it('parses and composes proxy addresses', () => {
    expect(parseProxyAddress('tcp:0.0.0.0:80')).toEqual({
      type: 'tcp',
      address: '0.0.0.0',
      port: '80',
    });
    expect(parseProxyAddress('unix:/tmp/app.sock')).toEqual({
      type: 'unix',
      address: '/tmp/app.sock',
      port: '',
    });
    expect(parseProxyAddress('')).toEqual({ type: 'tcp', address: '', port: '' });
    expect(composeProxyAddress('udp', '0.0.0.0', '53')).toBe('udp:0.0.0.0:53');
    expect(composeProxyAddress('unix', '/tmp/app.sock', '')).toBe('unix:/tmp/app.sock');
    expect(composeProxyAddress('tcp', '', '80')).toBe('');
  });

  it('parses unknown device types into other with bare preserved', () => {
    const items = parseDevices({
      custom: { type: 'none' } as never,
      disk0: { type: 'disk', source: '/data', path: '/mnt/data' },
    });
    expect(items[0]).toMatchObject({ name: 'custom', kind: 'other', deviceType: 'none' });
    expect(buildDevicesRecord(items)).toEqual({
      custom: { type: 'none' },
      disk0: { type: 'disk', source: '/data', path: '/mnt/data' },
    });
  });

  it('dedupes device names', () => {
    expect(dedupeDeviceName('eth', ['eth-1', 'eth-2'])).toBe('eth-3');
    expect(dedupeDeviceName('disk-device', [])).toBe('disk-device-1');
  });
});

describe('profile yaml mode', () => {
  it('exports payload yaml without readonly fields and parses round trip', () => {
    const state = createProfileFormState(sampleProfile);
    const payload = buildProfilePayload(
      state.values,
      state.devices,
      state.extraConfig,
      sampleProfile,
    );
    const yaml = payloadToYaml(payload);
    expect(yaml).not.toContain('etag');
    expect(yaml).not.toContain('used_by');
    expect(yaml).not.toContain('access_entitlements');
    const parsed = yamlToObject(yaml);
    expect(parsed.name).toBe('web');
    expect(parsed.config).toMatchObject({ 'limits.cpu': '2', 'custom.key': 'custom' });
    expect(parsed.devices).toMatchObject({ eth0: { type: 'nic', network: 'incusbr0' } });
  });

  it('rejects non-mapping yaml roots', () => {
    expect(() => yamlToObject('- a\n- b')).toThrow();
    expect(() => yamlToObject('just-a-string')).toThrow();
    expect(() => yamlToObject('')).toThrow();
  });
});
