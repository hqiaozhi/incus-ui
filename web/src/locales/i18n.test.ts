import enUS from '@/locales/en-US.json';
import zhCN from '@/locales/zh-CN.json';

function flattenKeys(value: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === 'object') {
      return flattenKeys(child as Record<string, unknown>, path);
    }
    return [path];
  });
}

describe('locale resources', () => {
  it('keeps zh-CN and en-US keys aligned', () => {
    const zhKeys = flattenKeys(zhCN).sort();
    const enKeys = flattenKeys(enUS).sort();
    expect(zhKeys).toEqual(enKeys);
  });

  it('uses four-character Chinese labels for navigation menus', () => {
    const labels = Object.entries(zhCN.nav)
      .filter(([key]) => !['menu', 'collapse', 'expand'].includes(key))
      .map(([, value]) => String(value));
    expect(labels.every((label) => [...label].length === 4)).toBe(true);
  });

  it('has no empty translations', () => {
    const emptyValues = [
      ...flattenKeys(zhCN).filter((key) => {
        const value = key
          .split('.')
          .reduce<unknown>((acc, part) => (acc as Record<string, unknown>)[part], zhCN);
        return typeof value !== 'string' || value.trim() === '';
      }),
      ...flattenKeys(enUS).filter((key) => {
        const value = key
          .split('.')
          .reduce<unknown>((acc, part) => (acc as Record<string, unknown>)[part], enUS);
        return typeof value !== 'string' || value.trim() === '';
      }),
    ];
    expect(emptyValues).toEqual([]);
  });
});
