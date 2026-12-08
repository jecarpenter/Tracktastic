import type { BlobStore } from '@/application/ports';

// IndexedDB, for values too big for localStorage (which the catalogs already fill). It stores
// Sets and Dates as they are. Any failure (private mode, blocked storage) acts like an empty store.

const DB = 'tracktastic';
const STORE = 'blobs';

let opening: Promise<IDBDatabase | null> | null = null;
function db(): Promise<IDBDatabase | null> {
  opening ||= new Promise(resolve => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return opening;
}

function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest): Promise<T | undefined> {
  return db().then(d => new Promise<T | undefined>(resolve => {
    if (!d) return resolve(undefined);
    try {
      const req = work(d.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result as T);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  }));
}

export const blobStore: BlobStore = {
  get: <T,>(key: string) => run<T>('readonly', s => s.get(key)),
  set: (key, value) => run('readwrite', s => s.put(value, key)).then(() => undefined),
  remove: key => run('readwrite', s => s.delete(key)).then(() => undefined),
};
