import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCloudSync } from './cloudSync';
import { SyncAuthError, type Gw2Api, type KeyValueStore, type SavedData, type SyncServer } from './ports';

function memoryStore(initial: Record<string, unknown> = {}): KeyValueStore & { data: Map<string, unknown> } {
  const data = new Map(Object.entries(initial).map(([k, v]) => [k, JSON.parse(JSON.stringify(v))]));
  return {
    data,
    get: <T,>(k: string, fallback: T) => (data.has(k) ? JSON.parse(JSON.stringify(data.get(k))) : fallback),
    set: (k, v) => { data.set(k, JSON.parse(JSON.stringify(v))); },
    remove: k => { data.delete(k); },
  };
}

/** A fake sync service holding one account's data, with the newest-wins rule of the real one. */
function fakeServer(remote: SavedData | null = null) {
  const state = { remote, saves: 0, tokens: [] as string[], rejectNext: false };
  const auth = (t: string) => {
    state.tokens.push(t);
    if (state.rejectNext) { state.rejectNext = false; throw new SyncAuthError('expired'); }
  };
  const server: SyncServer = {
    load: async t => { auth(t); return state.remote && structuredClone(state.remote); },
    save: async (t, saved) => {
      auth(t);
      state.saves++;
      if (state.remote && state.remote.updatedAt > saved.updatedAt) return structuredClone(state.remote);
      state.remote = structuredClone(saved);
      return structuredClone(saved);
    },
    remove: async t => { auth(t); state.remote = null; },
  };
  return { server, state };
}

function fakeApi() {
  let n = 0;
  const calls: string[] = [];
  const api = {
    getWithKey: async (path: string) => { calls.push(path); return { subtoken: `sub-${++n}` }; },
  } as unknown as Gw2Api;
  return { api, calls };
}

let clock = 1_000_000;
const now = () => clock;
beforeEach(() => { clock = 1_000_000; vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('cloud sync', () => {
  it('ignores re-saving a value that has not changed', () => {
    const local = memoryStore({ tracked: [{ id: 'aurora' }] });
    const { store } = createCloudSync(fakeApi().api, fakeServer().server, local, { now });
    store.set('tracked', [{ id: 'aurora' }]);
    expect(local.data.has('cloudMeta')).toBe(false);
    clock += 5;
    store.set('tracked', [{ id: 'vision' }]);
    expect(local.get('cloudMeta', null)).toMatchObject({ localAt: clock });
  });

  it('uploads this browser\'s data the first time an account has nothing saved', async () => {
    const local = memoryStore({ tracked: [{ id: 'aurora' }], manual: { a: true }, view: 'home' });
    const { server, state } = fakeServer();
    const cloud = createCloudSync(fakeApi().api, server, local, { now });
    await cloud.connect('KEY', 'acct-1');
    // Only goals, ticks and map overrides go up, not view settings
    expect(state.remote?.data).toEqual({ tracked: [{ id: 'aurora' }], manual: { a: true } });
    expect(cloud.status()).toMatchObject({ state: 'synced' });
  });

  it('replaces older local data with the account\'s copy and tells the app', async () => {
    const local = memoryStore({ tracked: [{ id: 'aurora' }] });
    const { server } = fakeServer({ data: { tracked: [{ id: 'vision' }], manual: { x: 1 } }, updatedAt: 5_000_000 });
    const cloud = createCloudSync(fakeApi().api, server, local, { now });
    const heard: string[] = [];
    cloud.store.subscribe(k => heard.push(k));
    await cloud.connect('KEY', 'acct-1');
    expect(local.get('tracked', null)).toEqual([{ id: 'vision' }]);
    expect(local.get('manual', null)).toEqual({ x: 1 });
    expect(heard.sort()).toEqual(['manual', 'tracked']);
    // The replaced local data is kept aside
    expect(local.get<{ data: unknown } | null>('cloudBackup', null)?.data).toEqual({ tracked: [{ id: 'aurora' }] });
  });

  it('keeps local changes made after the account\'s copy', async () => {
    const local = memoryStore({ tracked: [] });
    const { server, state } = fakeServer({ data: { tracked: [{ id: 'old' }] }, updatedAt: 500 });
    const cloud = createCloudSync(fakeApi().api, server, local, { now });
    cloud.store.set('tracked', [{ id: 'new' }]); // changed at `clock`, after 500
    await cloud.connect('KEY', 'acct-1');
    expect(state.remote).toEqual({ data: { tracked: [{ id: 'new' }] }, updatedAt: clock });
  });

  it('uploads changes once, a few seconds after the last edit', async () => {
    const local = memoryStore();
    const { server, state } = fakeServer();
    const cloud = createCloudSync(fakeApi().api, server, local, { now, delay: 4000 });
    await cloud.connect('KEY', 'acct-1');
    const before = state.saves;
    for (let i = 0; i < 5; i++) { clock += 100; cloud.store.set('manual', { tick: i }); await vi.advanceTimersByTimeAsync(1000); }
    expect(state.saves).toBe(before);
    await vi.advanceTimersByTimeAsync(4000);
    expect(state.saves).toBe(before + 1);
    expect(state.remote?.data).toEqual({ manual: { tick: 4 } });
  });

  it('takes the service\'s copy when another device saved more recently', async () => {
    const local = memoryStore();
    const { server, state } = fakeServer();
    const cloud = createCloudSync(fakeApi().api, server, local, { now, delay: 10 });
    await cloud.connect('KEY', 'acct-1');
    state.remote = { data: { manual: { other: true } }, updatedAt: clock + 10_000 }; // another device, later
    clock += 1;
    cloud.store.set('manual', { mine: true });
    await vi.advanceTimersByTimeAsync(20);
    expect(local.get('manual', null)).toEqual({ other: true });
  });

  it('takes the account\'s copy over data another account left in this browser', async () => {
    const local = memoryStore({ tracked: [{ id: 'theirs' }], cloudMeta: { account: 'acct-other', localAt: 9_999_999, serverAt: 9_999_999 } });
    const { server } = fakeServer({ data: { tracked: [{ id: 'mine' }] }, updatedAt: 10 });
    const cloud = createCloudSync(fakeApi().api, server, local, { now });
    await cloud.connect('KEY', 'acct-1');
    expect(local.get('tracked', null)).toEqual([{ id: 'mine' }]);
  });

  it('makes an account-only subtoken, reuses it, and replaces it when turned down', async () => {
    const local = memoryStore();
    const { api, calls } = fakeApi();
    const { server, state } = fakeServer();
    const cloud = createCloudSync(api, server, local, { now });
    await cloud.connect('KEY', 'acct-1');
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatch(/^\/createsubtoken\?permissions=account&expire=/);
    await cloud.refresh();
    expect(calls).toHaveLength(1);
    state.rejectNext = true;
    await cloud.refresh();
    expect(calls).toHaveLength(2);
    expect(state.tokens.at(-1)).toBe('sub-2');
    expect(cloud.status()).toMatchObject({ state: 'synced' });
  });

  it('deletes the saved copy and stops syncing', async () => {
    const local = memoryStore({ tracked: [{ id: 'aurora' }] });
    const { server, state } = fakeServer();
    const cloud = createCloudSync(fakeApi().api, server, local, { now, delay: 10 });
    await cloud.connect('KEY', 'acct-1');
    await cloud.deleteRemote();
    expect(state.remote).toBeNull();
    expect(cloud.status()).toEqual({ state: 'off' });
    cloud.store.set('tracked', []);
    await vi.advanceTimersByTimeAsync(50);
    expect(state.remote).toBeNull();
    expect(local.get('tracked', null)).toEqual([]);
  });

  it('does nothing without a sync service', async () => {
    const local = memoryStore({ tracked: [] });
    const cloud = createCloudSync(fakeApi().api, null, local, { now });
    expect(cloud.available).toBe(false);
    await cloud.connect('KEY', 'acct-1');
    expect(cloud.status()).toEqual({ state: 'off' });
  });
});
