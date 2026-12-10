import type { Gw2Api, KeyValueStore, SavedData, SyncServer } from './ports';
import { SyncAuthError } from './ports';

// Keeps the player's goals and ticks in step with Tracktastic's sync service, so they follow the
// GW2 account to other browsers. Everything is saved locally first, as before; when an account is
// connected, changes go up a few seconds after the last edit, and newer data comes down when the
// account connects or the page comes back into view. The newest copy wins.

/** What follows the account. View settings and cached API data stay in the browser. */
export const SYNCED_KEYS = ['tracked', 'manual', 'mapOverrides', 'characterPrefs'] as const;
const SYNCED = new Set<string>(SYNCED_KEYS);

/** Bookkeeping, saved locally: which account this browser's data was last synced with, and when. */
interface Meta { account?: string; localAt: number; serverAt: number }
const META = 'cloudMeta';
/** The local data as it was before a download replaced it, in case it's ever wanted back. */
const BACKUP = 'cloudBackup';

export type CloudStatus =
  | { state: 'off' }
  | { state: 'syncing' }
  | { state: 'synced'; at: number }
  | { state: 'error'; message: string };

/** The store the app saves through, which also announces values that arrive from the service. */
export interface ObservableStore extends KeyValueStore {
  /** Calls `fn` with each key whose value arrived from the service. Returns an unsubscribe. */
  subscribe(fn: (key: string) => void): () => void;
}

const TOKEN_LIFE = 60 * 60 * 1000;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function createCloudSync(api: Gw2Api, server: SyncServer | null, inner: KeyValueStore, {
  now = () => Date.now(), delay = 4000,
}: { now?: () => number; delay?: number } = {}) {
  const keyListeners = new Set<(key: string) => void>();
  const statusListeners = new Set<() => void>();
  let status: CloudStatus = { state: 'off' };
  let session: { key: string; account: string; token?: string; tokenUntil: number } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> = Promise.resolve();

  const setStatus = (s: CloudStatus) => { status = s; statusListeners.forEach(f => f()); };
  const meta = () => inner.get<Meta>(META, { localAt: 0, serverAt: 0 });
  const setMeta = (m: Meta) => inner.set(META, m);
  const snapshot = () => Object.fromEntries(
    SYNCED_KEYS.map(k => [k, inner.get<unknown>(k, null)] as const).filter(([, v]) => v != null),
  );

  // ----- the store the app uses: saving a synced value notes the change and schedules an upload -----
  const touched = () => {
    setMeta({ ...meta(), localAt: now() });
    if (session) { clearTimeout(timer); timer = setTimeout(() => { void queue(push); }, delay); }
  };
  const store: ObservableStore = {
    get: (key, fallback) => inner.get(key, fallback),
    set(key, value) {
      // The app re-saves values on every load, so only a real change counts
      if (SYNCED.has(key) && same(inner.get<unknown>(key, null), value)) return;
      inner.set(key, value);
      if (SYNCED.has(key)) touched();
    },
    remove(key) {
      const had = inner.get<unknown>(key, null) != null;
      inner.remove(key);
      if (SYNCED.has(key) && had) touched();
    },
    subscribe(fn) { keyListeners.add(fn); return () => { keyListeners.delete(fn); }; },
  };

  /** One request at a time, so an upload and a download never cross. */
  const queue = (job: () => Promise<void>) => (running = running.then(job, job));

  async function token(fresh = false): Promise<string> {
    const s = session!;
    if (!fresh && s.token && s.tokenUntil > now() + 60_000) return s.token;
    // Only the "account" permission, and it expires within the hour
    const expire = new Date(now() + TOKEN_LIFE).toISOString().replace(/\.\d+Z$/, 'Z');
    const { subtoken } = await api.getWithKey<{ subtoken: string }>(`/createsubtoken?permissions=account&expire=${encodeURIComponent(expire)}`, s.key);
    s.token = subtoken;
    s.tokenUntil = now() + TOKEN_LIFE;
    return subtoken;
  }
  /** Runs a call with a token, making a fresh one once if the service turns the old one down. */
  async function withToken<T>(call: (t: string) => Promise<T>): Promise<T> {
    try { return await call(await token()); } catch (err) {
      if (err instanceof SyncAuthError) return call(await token(true));
      throw err;
    }
  }

  /** Replaces the local data with the service's copy and tells the app. */
  function apply(saved: SavedData, account: string) {
    const local = snapshot();
    if (Object.keys(local).length && !same(local, saved.data)) inner.set(BACKUP, { data: local, at: now() });
    SYNCED_KEYS.forEach(k => {
      const before = inner.get<unknown>(k, null);
      const after = saved.data[k] ?? null;
      if (same(before, after)) return;
      if (after == null) inner.remove(k); else inner.set(k, after);
      keyListeners.forEach(f => f(k));
    });
    setMeta({ account, localAt: saved.updatedAt, serverAt: saved.updatedAt });
  }

  async function upload(updatedAt: number, keepalive = false) {
    if (!session || !server) return;
    const account = session.account;
    const sent: SavedData = { data: snapshot(), updatedAt };
    const kept = await withToken(t => server.save(t, sent, keepalive));
    if (kept.updatedAt !== sent.updatedAt) apply(kept, account); // another device saved more recently
    else setMeta({ ...meta(), account, localAt: Math.max(meta().localAt, updatedAt), serverAt: updatedAt });
  }

  async function push() {
    if (!session || !server) return;
    const m = meta();
    // Not yet in step with this account (say the first check failed): do the full check instead
    if (m.account !== session.account) return reconcile();
    if (m.localAt <= m.serverAt) return;
    await guarded(() => upload(m.localAt));
  }

  /** Brings this browser and the service into step: whichever copy changed last wins. */
  async function reconcile() {
    if (!session || !server) return;
    const account = session.account;
    await guarded(async () => {
      const remote = await withToken(t => server.load(t));
      const m = meta();
      if (!remote) return upload(m.localAt || now()); // first time for this account
      if (m.account && m.account !== account) return apply(remote, account); // a different account's data was here
      if (m.account === account && remote.updatedAt === m.serverAt) {
        if (m.localAt > m.serverAt) return upload(m.localAt); // only this browser changed
        return; // already in step
      }
      if (remote.updatedAt >= m.localAt) return apply(remote, account);
      return upload(m.localAt);
    });
  }

  async function guarded(job: () => Promise<void>) {
    setStatus({ state: 'syncing' });
    try {
      await job();
      setStatus({ state: 'synced', at: now() });
    } catch (err) {
      setStatus({ state: 'error', message: (err as Error).message || 'Sync failed' });
    }
  }

  function disconnect() {
    clearTimeout(timer);
    session = null;
    setStatus({ state: 'off' });
  }

  return {
    store,
    /** False when the app was built without a sync service address. */
    available: !!server,
    status: () => status,
    subscribeStatus(fn: () => void) { statusListeners.add(fn); return () => { statusListeners.delete(fn); }; },

    /** Starts syncing with an account, or checks for newer data if it's already connected. */
    connect(key: string, account: string) {
      if (!server) return Promise.resolve();
      if (!session || session.account !== account || session.key !== key) session = { key, account, tokenUntil: 0 };
      return queue(reconcile);
    },
    /** Checks for data saved elsewhere, e.g. when the page comes back into view. */
    refresh() { return session ? queue(reconcile) : Promise.resolve(); },
    /** Sends any waiting change straight away, as the page closes. */
    flush() {
      if (!session || !server) return;
      clearTimeout(timer);
      const m = meta();
      if (m.account === session.account && m.localAt > m.serverAt && session.token && session.tokenUntil > now()) {
        void server.save(session.token, { data: snapshot(), updatedAt: m.localAt }, true).catch(() => {});
      }
    },
    disconnect,
    /** Deletes the account's copy on the service and stops syncing. Local data stays. Throws on failure. */
    async deleteRemote() {
      if (!session || !server) return;
      const s = server;
      clearTimeout(timer);
      let failure: Error | null = null;
      await queue(async () => {
        try { await withToken(t => s.remove(t)); } catch (err) { failure = err as Error; }
      });
      if (failure) {
        setStatus({ state: 'error', message: (failure as Error).message || 'Could not delete the saved copy' });
        throw failure;
      }
      setMeta({ localAt: meta().localAt, serverAt: 0 });
      disconnect();
    },
  };
}

export type CloudSync = ReturnType<typeof createCloudSync>;
