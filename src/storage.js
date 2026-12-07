import { useEffect, useState } from 'react';

// Browser storage for per-viewer conveniences; failures (private mode, blocked storage) are ignored
const PREFIX = 'tracktastic:';

export const store = {
  get(k, d) {
    try { const v = localStorage.getItem(PREFIX + k); return v == null ? d : JSON.parse(v); } catch { return d; }
  },
  set(k, v) { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch { /* ignore */ } },
  del(k) { try { localStorage.removeItem(PREFIX + k); } catch { /* ignore */ } },
};

export function useStoredState(key, initial) {
  const [value, setValue] = useState(() => store.get(key, initial));
  useEffect(() => { store.set(key, value); }, [key, value]);
  return [value, setValue];
}
