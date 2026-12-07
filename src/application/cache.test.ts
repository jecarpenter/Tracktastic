import { describe, expect, it, vi } from 'vitest';
import { cachedLoader, peekCached } from './cache';
import type { KeyValueStore } from './ports';

// The ports make use cases testable with in-memory fakes: no browser storage, no network.
function memoryStore(initial: Record<string, unknown> = {}): KeyValueStore & { data: Record<string, unknown> } {
  const data = { ...initial };
  return {
    data,
    get: <T,>(key: string, fallback: T) => (key in data ? data[key] as T : fallback),
    set: (key, value) => { data[key] = value; },
    remove: key => { delete data[key]; },
  };
}

describe('cachedLoader', () => {
  it('loads once and serves later calls from the store', async () => {
    const store = memoryStore();
    const load = vi.fn(async () => [1, 2, 3]);
    const get = cachedLoader(store, 'k', load);
    await expect(get()).resolves.toEqual([1, 2, 3]);
    await expect(get()).resolves.toEqual([1, 2, 3]);
    expect(load).toHaveBeenCalledTimes(1);
    // A new session reads the stored copy instead of loading again
    const again = vi.fn(async () => [9]);
    await expect(cachedLoader(store, 'k', again)()).resolves.toEqual([1, 2, 3]);
    expect(again).not.toHaveBeenCalled();
  });

  it('ignores a stored copy from another version or past its age', async () => {
    const store = memoryStore({ old: { at: Date.now(), v: 2, value: 'old' }, stale: { at: 0, v: 1, value: 'stale' } });
    await expect(cachedLoader(store, 'old', async () => 'new', { version: 3 })()).resolves.toBe('new');
    await expect(cachedLoader(store, 'stale', async () => 'fresh')()).resolves.toBe('fresh');
    expect(peekCached(store, 'old', 3)).toBe('new');
  });

  it('forgets a failed load so the next call retries', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce('ok');
    const get = cachedLoader(memoryStore(), 'k', load);
    await expect(get()).rejects.toThrow('offline');
    await expect(get()).resolves.toBe('ok');
  });
});
