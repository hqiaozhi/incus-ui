import type { LxdInstance } from '@/shared/types/instance';

/** 传给 Incus exec 接口的终端参数。 */
export interface ExecPayload {
  command: string[];
  environment: Record<string, string>;
  interactive: boolean;
}

const KNOWN_SHELLS = ['bash', 'sh', 'zsh', 'fish', 'dash', 'ash', 'ksh', 'tcsh', 'csh'];

const LINUX_PATH =
  '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/snap/bin:/run/current-system/sw/bin';

export function isWindowsInstance(instance: LxdInstance): boolean {
  const os = (instance.config?.['image.os'] ?? '').toLowerCase();
  const description = (instance.config?.['image.description'] ?? '').toLowerCase();
  return os.includes('windows') || description.includes('windows');
}

export function defaultTerminalCommand(instance: LxdInstance): string {
  if (isWindowsInstance(instance)) {
    return 'powershell.exe';
  }
  const os = (instance.config?.['image.os'] ?? '').toLowerCase();
  // Alpine 默认镜像通常只带 busybox sh，没有 bash
  if (os.includes('alpine')) {
    return 'sh';
  }
  return 'bash';
}

export function parseCommandText(command: string): string[] {
  return command
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);
}

/** 根据实例类型与命令构造 exec 请求体。 */
export function buildExecPayload(instance: LxdInstance, commandText: string): ExecPayload {
  const command = parseCommandText(commandText);
  const interactive = !isWindowsInstance(instance);
  if (!interactive) {
    return { command, environment: {}, interactive };
  }
  const environment: Record<string, string> = {
    TERM: 'xterm-256color',
    COLORTERM: 'truecolor',
    HOME: '/root',
    PATH: LINUX_PATH,
    LANG: 'C.UTF-8',
    USER: 'root',
  };
  const executable = command[0] ?? '';
  const name = executable.split('/').pop() ?? '';
  if (KNOWN_SHELLS.includes(name)) {
    environment.SHELL = executable.startsWith('/') ? executable : `/bin/${name}`;
  }
  return { command, environment, interactive };
}

export interface WindowsLineState {
  length: number;
}

export function createWindowsLineState(): WindowsLineState {
  return { length: 0 };
}

/**
 * 将 xterm 按键转换为无 PTY 的 Windows exec 输入：
 * 退格使用 BS，回车补全为 CRLF，空行退格直接丢弃。
 */
export function translateWindowsInput(data: string, state: WindowsLineState): string {
  let outgoing = '';
  for (const char of data) {
    if (char === '\x7f' || char === '\b') {
      if (state.length > 0) {
        outgoing += '\b';
        state.length -= 1;
      }
    } else if (char === '\r' || char === '\n') {
      outgoing += '\r\n';
      state.length = 0;
    } else {
      outgoing += char;
      state.length += 1;
    }
  }
  return outgoing;
}

/** 将 Incus operation 地址转换为经后端代理的 WebSocket 路径。 */
export function buildOperationWsPath(operation: string): string {
  const path = operation.split('?')[0] ?? '';
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `/api/incus-ws${normalized}/websocket`;
}

/** 构造浏览器侧连接 Incus operation WebSocket 的完整地址。 */
export function buildIncusWsUrl(
  operation: string,
  secret: string,
  location: Pick<Location, 'protocol' | 'host'> = window.location,
): string {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${location.host}${buildOperationWsPath(operation)}?secret=${encodeURIComponent(secret)}`;
}
