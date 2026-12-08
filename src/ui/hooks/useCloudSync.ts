import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { AccountSnapshot } from '@/domain/model';
import { useServices } from '../services';
import { useStoredState } from './useStoredState';

/**
 * Keeps goals and ticks synced with the connected GW2 account while the player has it switched on:
 * connects after each account sync, checks for newer data when the page comes back into view,
 * and sends any waiting change as the page closes.
 */
export function useCloudSync(account: AccountSnapshot | null, apiKey: string) {
  const { cloud } = useServices();
  const [enabled, setEnabled] = useStoredState('cloudSync', true);
  const status = useSyncExternalStore(cloud.subscribeStatus, cloud.status);
  // The key the account was synced with; read when the account changes, not on every keystroke
  const keyRef = useRef(apiKey);
  useEffect(() => { keyRef.current = apiKey.trim(); }, [apiKey]);

  const accountId = account?.accountId;
  useEffect(() => {
    if (cloud.available && enabled && accountId && keyRef.current) void cloud.connect(keyRef.current, accountId);
    else cloud.disconnect();
  }, [cloud, enabled, accountId, account]);

  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') void cloud.refresh(); else cloud.flush(); };
    const onHide = () => cloud.flush();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pagehide', onHide);
    };
  }, [cloud]);

  return {
    available: cloud.available,
    enabled, setEnabled, status,
    deleteRemote: async () => { await cloud.deleteRemote(); setEnabled(false); },
  };
}
