import { loadDefinitions, syncAccount } from './account';
import { createCatalogs } from './catalogs';
import { createCloudSync } from './cloudSync';
import { loadInventoryInfo, recipesUsing } from './inventory';
import { createPriceLoader } from './prices';
import { loadToday } from './today';
import { loadAchievementScore } from './points';
import { sourceAchievements, wikiAcquisition } from './collections';
import type { WardrobeEntry } from './catalogs';
import type { Gw2Api, KeyValueStore, SyncServer, Wiki } from './ports';
import type { WardrobeType } from '@/domain/model';

/**
 * Every use case the UI can call, bound to the adapters it runs on. The UI receives this object
 * (see ui/services.tsx) and never touches the API or storage directly.
 */
export function createServices(api: Gw2Api, localStore: KeyValueStore, syncServer: SyncServer | null = null, wiki: Wiki | null = null) {
  // Everything saves through the cloud sync's store, which notices changes to goals and ticks
  const cloud = createCloudSync(api, syncServer, localStore);
  const store = cloud.store;
  const catalogs = createCatalogs(api, store);
  const prices = createPriceLoader(api);
  return {
    store,
    catalogs,
    cloud,
    loadDefinitions: (ids: number[]) => loadDefinitions(api, ids),
    syncAccount: (key: string, achievementIds: number[]) => syncAccount(api, key, achievementIds),
    loadInventoryInfo: (key: string, itemIds: number[]) => loadInventoryInfo(api, catalogs, prices, key, itemIds),
    /** Trading Post prices by item id; untradeable items are left out. */
    loadPrices: prices,
    loadToday: (key: string) => loadToday(api, key),
    loadAchievementScore: (key: string) => loadAchievementScore(api, catalogs, key),
    /** How the wiki says to get a collection entry; null when there's no wiki or no page. */
    wikiAcquisition: (type: WardrobeType, entry: WardrobeEntry) => (wiki ? wikiAcquisition(wiki, type, entry) : Promise.resolve(null)),
    sourceAchievements: (entry: WardrobeEntry) => sourceAchievements(api, entry),
    recipesUsing: (itemId: number) => recipesUsing(api, itemId),
  };
}

export type Services = ReturnType<typeof createServices>;
