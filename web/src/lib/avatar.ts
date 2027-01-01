const AVATAR_COLORS = [
  '#DCE9FF',
  '#E6E3FF',
  '#DCF4E7',
  '#FDEBD3',
  '#FCE3E1',
  '#D9F1F5',
  '#F4E2F7',
  '#FCE0EA',
  '#E3E9F2',
  '#E9F3D9',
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
