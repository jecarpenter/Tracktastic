import type { AccountSnapshot } from '@/domain/model';
import type { BlobStore } from './ports';

// The last account sync, kept so a returning player sees their account straight away while a
// fresh sync runs. It's saved under a fingerprint of the key rather than the key itself, and only
// shown for the same key, so changing keys never shows another account's data.

const KEY = 'account';
interface Cached { owner: string; account: AccountSnapshot }

/** A short FNV-1a hash: enough to tell keys apart, without storing the key again. */
export function keyFingerprint(key: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36) + ':' + key.length;
}

export function createAccountCache(blobs: BlobStore) {
  return {
    /** The account last synced with this key, or null. */
    async load(key: string): Promise<AccountSnapshot | null> {
      const saved = await blobs.get<Cached>(KEY);
      return saved && saved.owner === keyFingerprint(key.trim()) ? saved.account : null;
    },
    save: (key: string, account: AccountSnapshot) => blobs.set(KEY, { owner: keyFingerprint(key.trim()), account }),
    clear: () => blobs.remove(KEY),
  };
}

export type AccountCache = ReturnType<typeof createAccountCache>;
