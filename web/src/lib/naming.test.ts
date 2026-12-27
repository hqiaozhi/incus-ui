import { nextAvailableName } from './naming';

describe('nextAvailableName', () => {
  it('starts at 1 when no names conflict', () => {
    expect(nextAvailableName('profile', [])).toBe('profile-1');
    expect(nextAvailableName('project', ['default'])).toBe('project-1');
  });

  it('skips existing names case-insensitively', () => {
    expect(nextAvailableName('profile', ['Profile-1', 'profile-2'])).toBe('profile-3');
    expect(nextAvailableName('acl', ['acl-1', 'acl-3'])).toBe('acl-2');
  });
});
