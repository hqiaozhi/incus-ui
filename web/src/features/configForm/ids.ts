let counter = 0;

export function nextFormId(prefix: string): string {
  counter += 1;
  return `${prefix}-${counter}`;
}
