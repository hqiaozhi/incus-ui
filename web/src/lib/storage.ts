const PREFIX = 'incus-ui:';

export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(`${PREFIX}${key}`);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(`${PREFIX}${key}`, value);
  } catch {
    // 隐私模式下 localStorage 可能不可用，忽略即可
  }
}

export function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(`${PREFIX}${key}`);
  } catch {
    // 同上
  }
}
