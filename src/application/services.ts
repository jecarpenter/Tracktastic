import { loadDefinitions, syncAccount } from './account';
import { createCatalogs } from './catalogs';
import { createCloudSync } from './cloudSync';
import { loadInventoryInfo, recipesUsing } from './inventory';
import type { Gw2Api, KeyValueStore, SyncServer } from './ports';

/**
 * Every use case the UI can call, bound to the adapters it runs on. The UI receives this object
 * (see ui/services.tsx) and never touches the API or storage directly.
 */
export function createServices(api: Gw2Api, localStore: KeyValueStore, syncServer: SyncServer | null = null) {
  // Everything saves through the cloud sync's store, which notices changes to goals and ticks
  const cloud = createCloudSync(api, syncServer, localStore);
  const store = cloud.store;
  const catalogs = createCatalogs(api, store);
  return {
    store,
    catalogs,
    cloud,
    loadDefinitions: (ids: number[]) => loadDefinitions(api, ids),
    syncAccount: (key: string, achievementIds: number[]) => syncAccount(api, key, achievementIds),
    loadInventoryInfo: (key: string, itemIds: number[]) => loadInventoryInfo(api, catalogs, key, itemIds),
    recipesUsing: (itemId: number) => recipesUsing(api, itemId),
  };
}

export type Services = ReturnType<typeof createServices>;
