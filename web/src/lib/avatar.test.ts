import { getAvatarColor, getAvatarInitial } from './avatar';

describe('avatar helpers', () => {
  it('uses the first character of the username', () => {
    expect(getAvatarInitial('admin')).toBe('A');
    expect(getAvatarInitial('  张三 ')).toBe('张');
    expect(getAvatarInitial('')).toBe('?');
    expect(getAvatarInitial(undefined)).toBe('?');
  });

  it('maps usernames to stable colors', () => {
    expect(getAvatarColor('admin')).toBe(getAvatarColor('admin'));
    expect(getAvatarColor('admin')).toMatch(/^#[0-9a-f]{6}$/i);
    expect(getAvatarColor('')).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
