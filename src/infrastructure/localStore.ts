import type { KeyValueStore } from '@/application/ports';

// Browser storage for per-viewer conveniences. Failures (private mode, blocked storage) are ignored.
const PREFIX = 'tracktastic:';

export const localStore: KeyValueStore = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(PREFIX + key);
      return v == null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* ignore */ }
  },
  remove(key) {
    try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
  },
};
