import type { SavedData, SyncServer } from '@/application/ports';
import { SyncAuthError } from '@/application/ports';

// Tracktastic's sync service (worker/) over fetch. It receives only short-lived GW2 subtokens
// limited to the "account" permission, never the player's API key.

/** Where the deployed service lives. Empty turns sync off; VITE_SYNC_URL overrides it for testing. */
const DEFAULT_URL = 'https://tracktastic-sync.jecarpenter.workers.dev';
export const SYNC_URL: string = (import.meta.env.VITE_SYNC_URL as string | undefined) ?? DEFAULT_URL;

async function call(method: string, token: string, body?: SavedData, keepalive = false): Promise<Response> {
  const res = await fetch(`${SYNC_URL.replace(/\/$/, '')}/v1/data`, {
    method,
    keepalive,
    headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  if (res.status === 401) throw new SyncAuthError('The sync service did not accept the account token');
  return res;
}

async function failure(res: Response): Promise<Error> {
  const body = await res.json().catch(() => ({})) as { error?: string };
  return new Error(`Sync service: ${body.error || `error ${res.status}`}`);
}

export function createSyncHttp(): SyncServer | null {
  if (!SYNC_URL) return null;
  return {
    async load(token) {
      const res = await call('GET', token);
      if (res.status === 404) return null;
      if (!res.ok) throw await failure(res);
      return res.json();
    },
    async save(token, saved, keepalive) {
      const res = await call('PUT', token, saved, keepalive);
      // 409: the service already holds a newer copy, which it sends back
      if (res.ok || res.status === 409) return res.json();
      throw await failure(res);
    },
    async remove(token) {
      const res = await call('DELETE', token);
      if (!res.ok) throw await failure(res);
    },
  };
}
