import { useCallback, useEffect, useRef, useState } from 'react';
import type { AccountSnapshot } from '@/domain/model';
import { useServices } from '../services';
import { useStoredState } from './useStoredState';

/**
 * The API key and the account it syncs. Syncs on load with a remembered key, and again whenever
 * the set of tracked achievements changes (once definitions have settled).
 */
export function useAccount({ achievementIds, idsKey, loading, isBusy }: {
  achievementIds: number[];
  idsKey: string;
  /** Definitions are loading (state, so the sync re-checks when it changes)… */
  loading: boolean;
  /** …and the live answer, which is already true in the effect pass that starts a load. */
  isBusy: () => boolean;
}) {
  const { store, syncAccount, accountCache } = useServices();
  const [remember, setRemember] = useStoredState('remember', false);
  const [apiKey, setApiKey] = useState<string>(() => (store.get('remember', false) ? store.get('key', '') : ''));
  const [account, setAccount] = useState<AccountSnapshot | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');

  // With a remembered key the page waits for the account instead of showing the signed-out view and
  // then snapping to it: the last sync (kept in the browser) shows at once while a fresh one runs.
  // A first visit has nothing kept, so it waits for the sync itself, for 15 seconds at most.
  const [waiting, setWaiting] = useState(() => !!apiKey.trim());
  useEffect(() => {
    if (!waiting) return;
    let live = true;
    accountCache.load(apiKey).then(cached => { if (live && cached) setAccount(a => a || cached); });
    const cap = setTimeout(() => setWaiting(false), 15_000);
    return () => { live = false; clearTimeout(cap); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pending = waiting && !account && !error;

  useEffect(() => {
    if (remember && apiKey.trim()) store.set('key', apiKey.trim());
    // Not remembering the key means not keeping its account either
    if (!remember) { store.remove('key'); void accountCache.clear(); }
  }, [store, accountCache, remember, apiKey]);

  // The achievement set the last sync covered, so tracking a new goal can trigger a fresh one
  const syncedFor = useRef<string | null>(null);
  const sync = useCallback(async () => {
    const key = apiKey.trim();
    if (!key) { setError('Paste an API key first.'); return false; }
    syncedFor.current = idsKey;
    setSyncing(true);
    setError('');
    try {
      const fresh = await syncAccount(key, achievementIds);
      setAccount(fresh);
      if (remember) void accountCache.save(key, fresh);
      return true;
    } catch (err) {
      const message = (err as Error).message;
      setError(message + (/invalid (key|access token)/i.test(message) ? ' (check the key was copied fully)' : ''));
      return false;
    } finally {
      setSyncing(false);
    }
  }, [apiKey, achievementIds, idsKey, syncAccount, accountCache, remember]);

  useEffect(() => {
    // Wait for definitions to settle so dependency discovery doesn't trigger a sync per round
    if (!apiKey.trim() || syncing || isBusy() || syncedFor.current === idsKey) return;
    if (!account && !remember) return;
    // Starting a network sync is the external-system case effects exist for
    // eslint-disable-next-line react-hooks/set-state-in-effect
    sync();
  }, [idsKey, account, remember, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    apiKey, setApiKey, remember, setRemember, account, syncing, error, sync,
    /** A remembered key's account hasn't arrived yet (neither the kept copy nor a sync). */
    pending,
  };
}
