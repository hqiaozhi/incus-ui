import type { LxdInstance } from '@/shared/types/instance';

import {
  buildExecPayload,
  buildIncusWsUrl,
  buildOperationWsPath,
  createWindowsLineState,
  defaultTerminalCommand,
  isWindowsInstance,
  parseCommandText,
  translateWindowsInput,
} from './terminal';

function makeInstance(config: Record<string, string>): LxdInstance {
  return { name: 'demo', config } as unknown as LxdInstance;
}

describe('terminal helpers', () => {
  it('detects windows instances and picks default commands', () => {
    expect(isWindowsInstance(makeInstance({ 'image.os': 'Windows' }))).toBe(true);
    expect(isWindowsInstance(makeInstance({ 'image.description': 'Windows 11' }))).toBe(true);
    expect(isWindowsInstance(makeInstance({ 'image.os': 'Alpine' }))).toBe(false);
    expect(defaultTerminalCommand(makeInstance({ 'image.os': 'Windows' }))).toBe('powershell.exe');
    expect(defaultTerminalCommand(makeInstance({ 'image.os': 'alpine' }))).toBe('sh');
    expect(defaultTerminalCommand(makeInstance({ 'image.os': 'ubuntu' }))).toBe('bash');
  });

  it('parses command text and builds linux exec payload', () => {
    expect(parseCommandText('  /bin/bash  -l ')).toEqual(['/bin/bash', '-l']);
    const payload = buildExecPayload(makeInstance({ 'image.os': 'ubuntu' }), '/usr/bin/bash');
    expect(payload.command).toEqual(['/usr/bin/bash']);
    expect(payload.interactive).toBe(true);
    expect(payload.environment.TERM).toBe('xterm-256color');
    expect(payload.environment.SHELL).toBe('/usr/bin/bash');
  });

  it('builds non-interactive windows exec payload', () => {
    const payload = buildExecPayload(makeInstance({ 'image.os': 'windows' }), 'powershell.exe');
    expect(payload).toEqual({ command: ['powershell.exe'], environment: {}, interactive: false });
  });

  it('translates windows input with backspace and CRLF', () => {
    const state = createWindowsLineState();
    expect(translateWindowsInput('abc\b', state)).toBe('abc\b');
    expect(state.length).toBe(2);
    expect(translateWindowsInput('\b\b\b', state)).toBe('\b\b');
    expect(state.length).toBe(0);
    expect(translateWindowsInput('dir\r', state)).toBe('dir\r\n');
  });

  it('builds operation websocket paths and urls', () => {
    expect(buildOperationWsPath('/1.0/operations/abc?project=default')).toBe(
      '/api/incus-ws/1.0/operations/abc/websocket',
    );
    expect(
      buildIncusWsUrl('/1.0/operations/abc', 'sec ret', {
        protocol: 'https:',
        host: 'ui.example.com',
      }),
    ).toBe('wss://ui.example.com/api/incus-ws/1.0/operations/abc/websocket?secret=sec%20ret');
    expect(
      buildIncusWsUrl('/1.0/operations/abc', 's', { protocol: 'http:', host: '127.0.0.1:8080' }),
    ).toBe('ws://127.0.0.1:8080/api/incus-ws/1.0/operations/abc/websocket?secret=s');
  });
});
