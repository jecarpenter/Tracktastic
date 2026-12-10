import { loadDefinitions, syncAccount } from './account';
import { createCatalogs } from './catalogs';
import { createCloudSync } from './cloudSync';
import { loadInventoryInfo, recipesUsing } from './inventory';
import { createPriceLoader } from './prices';
import { achievementSources } from './recipes';
import { loadToday } from './today';
import { loadAchievementScore } from './points';
import { sourceAchievements, wikiAcquisition } from './collections';
import type { WardrobeEntry } from './catalogs';
import { createAccountCache } from './accountCache';
import { createGameInfo } from './gameInfo';
import type { BlobStore, Gw2Api, KeyValueStore, SyncServer, Wiki } from './ports';

const NO_BLOBS: BlobStore = { get: async () => undefined, set: async () => {}, remove: async () => {} };
import type { Item, WardrobeType } from '@/domain/model';
import type { RecipeBook } from '@/domain/recipes';
import type { GearIndex } from '@/domain/gearIndex';
import type { CollectionSources } from '@/domain/sources';

/**
 * Every use case the UI can call, bound to the adapters it runs on. The UI receives this object
 * (see ui/services.tsx) and never touches the API or storage directly.
 */
export function createServices(
  api: Gw2Api, localStore: KeyValueStore, syncServer: SyncServer | null = null, wiki: Wiki | null = null, blobs: BlobStore | null = null,
) {
  // Everything saves through the cloud sync's store, which notices changes to goals and ticks
  const cloud = createCloudSync(api, syncServer, localStore);
  const store = cloud.store;
  const catalogs = createCatalogs(api, store);
  const prices = createPriceLoader(api);
  // Item details don't change, so each is fetched once per visit
  const itemCache = new Map<number, Item>();
  const loadItems = async (ids: number[]): Promise<Record<number, Item>> => {
    const missing = [...new Set(ids)].filter(id => !itemCache.has(id));
    if (missing.length) (await api.getMany<Item>('/items', missing)).forEach(i => itemCache.set(i.id, i));
    return Object.fromEntries(ids.flatMap(id => (itemCache.has(id) ? [[id, itemCache.get(id)!]] : [])));
  };
  return {
    store,
    catalogs,
    cloud,
    loadDefinitions: (ids: number[]) => loadDefinitions(api, ids),
    syncAccount: (key: string, achievementIds: number[]) => syncAccount(api, key, achievementIds),
    /** The last sync, shown on load until a fresh one arrives; a no-op without somewhere to keep it. */
    accountCache: createAccountCache(blobs || NO_BLOBS),
    loadInventoryInfo: (key: string, itemIds: number[]) => loadInventoryInfo(api, catalogs, prices, key, itemIds),
    /** Trading Post prices by item id; untradeable items are left out. */
    loadPrices: prices,
    loadToday: (key: string) => loadToday(api, key),
    loadAchievementScore: (key: string) => loadAchievementScore(api, catalogs, key),
    /** How the wiki says to get a collection entry; null when there's no wiki or no page. */
    wikiAcquisition: (type: WardrobeType, entry: WardrobeEntry) => (wiki ? wikiAcquisition(wiki, type, entry) : Promise.resolve(null)),
    sourceAchievements: (entry: WardrobeEntry) => sourceAchievements(api, entry),
    recipesUsing: (itemId: number) => recipesUsing(api, itemId),
    /** How to make every item in the legendaries' recipe trees; a large file, so loaded on first use. */
    loadRecipeBook: (): Promise<RecipeBook> => import('@/content/recipeTree.json').then(m => m.default as unknown as RecipeBook),
    /** Where skins and minis come from (vendors, festivals, crafting, achievements); loaded on first use. */
    loadCollectionSources: (): Promise<CollectionSources> => import('@/content/collectionSources.json').then(m => m.default as unknown as CollectionSources),
    /** Item id → names of the achievements that reward it, for items earned rather than made. */
    achievementSources: (itemIds: number[]) => achievementSources(api, itemIds),
    /** Names, icons and rarity for items, by id. */
    loadItems,
    /** Every exotic, ascended and legendary piece of gear by slot and stats, plus runes and sigils; loaded on first use. */
    loadGearIndex: (): Promise<GearIndex> => import('@/content/gearIndex.json').then(m => m.default as unknown as GearIndex),
    /** Professions, specializations and stat combinations, for the profile page. */
    gameInfo: createGameInfo(api),
  };
}

export type Services = ReturnType<typeof createServices>;
