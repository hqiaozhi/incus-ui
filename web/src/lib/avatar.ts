const AVATAR_COLORS = [
  '#007AFF',
  '#5856D6',
  '#248A3D',
  '#C93400',
  '#D70015',
  '#0071A4',
  '#8944AB',
  '#D30F45',
  '#0A84FF',
  '#3634A3',
];

/** 取用户名首字作为头像内容。 */
export function getAvatarInitial(name?: string | null): string {
  const trimmed = (name ?? '').trim();
  if (!trimmed) {
    return '?';
  }
  return Array.from(trimmed)[0].toUpperCase();
}

/** 根据用户名稳定映射一个头像背景色，让不同用户呈现随机色彩。 */
export function getAvatarColor(seed?: string | null): string {
  const value = (seed ?? '').trim();
  if (!value) {
    return AVATAR_COLORS[0];
  }
  let hash = 0;
  for (const char of value) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}
