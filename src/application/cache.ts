import type { KeyValueStore } from './ports';

export const WEEK = 7 * 24 * 3600 * 1000;

interface Stored<T> { at: number; v?: number; value: T }

/**
 * A loader that runs once per session and keeps its result in the store for `maxAge`.
 * A failed load is forgotten so the next call tries again. Bump `version` when the shape changes.
 */
export function cachedLoader<T, A extends unknown[] = []>(
  store: KeyValueStore,
  key: string,
  load: (...args: A) => Promise<T>,
  { maxAge = WEEK, version = 1 }: { maxAge?: number; version?: number } = {},
): (...args: A) => Promise<T> {
  let pending: Promise<T> | null = null;
  return (...args: A) => {
    pending ??= (async () => {
      const cached = store.get<Stored<T> | null>(key, null);
      if (cached && cached.v === version && Date.now() - cached.at < maxAge) return cached.value;
      const value = await load(...args);
      store.set(key, { at: Date.now(), v: version, value } satisfies Stored<T>);
      return value;
    })().catch(err => { pending = null; throw err; });
    return pending;
  };
}

/** Reads a cached value without loading it, or null. */
export function peekCached<T>(store: KeyValueStore, key: string, version = 1): T | null {
  const cached = store.get<Stored<T> | null>(key, null);
  return cached && cached.v === version ? cached.value : null;
}
