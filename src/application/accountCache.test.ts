import { describe, expect, it } from 'vitest';
import type { AccountSnapshot } from '@/domain/model';
import type { BlobStore } from './ports';
import { createAccountCache, keyFingerprint } from './accountCache';

const memoryBlobs = (): BlobStore & { data: Map<string, unknown> } => {
  const data = new Map<string, unknown>();
  return {
    data,
    get: async <T,>(k: string) => data.get(k) as T | undefined,
    set: async (k, v) => { data.set(k, v); },
    remove: async k => { data.delete(k); },
  };
};
const account = { name: 'Someone.1234', mounts: new Set(['skyscale']) } as unknown as AccountSnapshot;

describe('account cache', () => {
  it('gives the account back only for the key that synced it', async () => {
    const cache = createAccountCache(memoryBlobs());
    await cache.save('KEY-A', account);
    expect(await cache.load(' KEY-A ')).toBe(account);
    expect(await cache.load('KEY-B')).toBeNull();
  });

  it('never stores the key itself', async () => {
    const blobs = memoryBlobs();
    await createAccountCache(blobs).save('SECRET-KEY-123', account);
    expect(JSON.stringify([...blobs.data.values()].map(v => (v as { owner: string }).owner))).not.toContain('SECRET');
  });

  it('forgets on clear', async () => {
    const cache = createAccountCache(memoryBlobs());
    await cache.save('KEY-A', account);
    await cache.clear();
    expect(await cache.load('KEY-A')).toBeNull();
  });

  it('fingerprints differ for different keys', () => {
    expect(keyFingerprint('abc')).not.toBe(keyFingerprint('abd'));
  });
});
