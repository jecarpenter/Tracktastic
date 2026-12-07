import { loadDefinitions, syncAccount } from './account';
import { createCatalogs } from './catalogs';
import { loadInventoryInfo, recipesUsing } from './inventory';
import type { Gw2Api, KeyValueStore } from './ports';

/**
 * Every use case the UI can call, bound to the adapters it runs on. The UI receives this object
 * (see ui/services.tsx) and never touches the API or storage directly.
 */
export function createServices(api: Gw2Api, store: KeyValueStore) {
  const catalogs = createCatalogs(api, store);
  return {
    store,
    catalogs,
    loadDefinitions: (ids: number[]) => loadDefinitions(api, ids),
    syncAccount: (key: string, achievementIds: number[]) => syncAccount(api, key, achievementIds),
    loadInventoryInfo: (key: string, itemIds: number[]) => loadInventoryInfo(api, catalogs, key, itemIds),
    recipesUsing: (itemId: number) => recipesUsing(api, itemId),
  };
}

export type Services = ReturnType<typeof createServices>;
