/** 根据现有名称生成不冲突的默认名称（如 profile-1、profile-2）。 */
export function nextAvailableName(prefix: string, existingNames: Iterable<string>): string {
  const used = new Set<string>();
  for (const name of existingNames) {
    used.add(name.toLowerCase());
  }
  let index = 1;
  while (used.has(`${prefix}-${index}`.toLowerCase())) {
    index += 1;
  }
  return `${prefix}-${index}`;
}
