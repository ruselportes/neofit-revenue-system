import { afterEach, describe, expect, it, vi } from 'vitest';
import { findNewVersion, isNewer } from '../src/newVersion';

const answer = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;

describe('the new version alert', () => {
  afterEach(() => vi.useRealTimers());

  it('compares versions number by number', () => {
    expect(isNewer('1.1.0', '1.0.0')).toBe(true);
    expect(isNewer('1.10.0', '1.9.0')).toBe(true);
    expect(isNewer('2.0.0', '1.9.9')).toBe(true);
    expect(isNewer('1.0.0', '1.0.0')).toBe(false);
    expect(isNewer('1.0.0', '1.1.0')).toBe(false);
  });

  it('ignores a version it cannot read', () => {
    for (const bad of [undefined, null, 2, '', '1.1', 'v1.1.0', '1.1.0-beta']) expect(isNewer(bad, '1.0.0')).toBe(false);
    expect(isNewer('1.1.0', '')).toBe(false);
  });

  it('gives the version only when the download page has a newer one', async () => {
    expect(await findNewVersion('1.0.0', answer({ latest: '1.1.0' }))).toBe('1.1.0');
    expect(await findNewVersion('1.1.0', answer({ latest: '1.1.0' }))).toBeNull();
    expect(await findNewVersion('1.0.0', answer({ latest: '1.0.0' }))).toBeNull();
  });

  it('stays quiet when the file is missing, broken or out of reach', async () => {
    expect(await findNewVersion('1.0.0', answer({ latest: '1.1.0' }, false))).toBeNull();
    expect(await findNewVersion('1.0.0', answer(null))).toBeNull();
    expect(await findNewVersion('1.0.0', (async () => { throw new Error('offline'); }) as typeof fetch)).toBeNull();
  });

  it('gives up on a slow connection', async () => {
    vi.useFakeTimers();
    const slow = ((_url: string, init: RequestInit) =>
      new Promise((_, reject) => init.signal!.addEventListener('abort', () => reject(new Error('aborted'))))) as unknown as typeof fetch;
    const result = findNewVersion('1.0.0', slow);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await result).toBeNull();
  });
});
