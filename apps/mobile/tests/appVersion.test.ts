import { describe, expect, it } from 'vitest';
import { versionText } from '../src/appVersion';

describe('the version shown in the app', () => {
  it('carries to the next number after 9', () => {
    expect(versionText('1.0.0', 9)).toBe('1.0.0.9');
    expect(versionText('1.0.0', 10)).toBe('1.0.1.0');
    expect(versionText('1.0.0', 16)).toBe('1.0.1.6');
    expect(versionText('1.0.0', 100)).toBe('1.1.0.0');
    expect(versionText('1.0.0', 1000)).toBe('2.0.0.0');
  });
});
