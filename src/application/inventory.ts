import type { AchievementDef, AchievementProgress, Item, WardrobeType } from '@/domain/model';
import type { InventoryInfo, ItemUses } from '@/domain/inventory';
import { WARDROBE } from '@/content/wardrobe';
import type { Catalogs } from './catalogs';
import type { Gw2Api } from './ports';

const bound = (it: Item) => (it.flags || []).some(f => f === 'AccountBound' || f === 'SoulbindOnAcquire');

/**
 * Everything the inventory advice needs beyond the synced account: item details, Trading Post
 * prices, all achievement progress, unlocked skins and the collection index. Only the account's
 * own endpoints get the key.
 */
export async function loadInventoryInfo(api: Gw2Api, catalogs: Catalogs, key: string, itemIds: number[]): Promise<InventoryInfo> {
  const [itemList, usesModule, progressList, skins, wardrobe, storable] = await Promise.all([
    api.getMany<Item>('/items', itemIds),
    // Large, so it only loads when the inventory page opens
    import('@/content/itemUses.json'),
    api.getWithKey<AchievementProgress[]>('/account/achievements', key).catch(() => null),
    api.getWithKey<number[]>('/account/skins', key).then(l => new Set(l)).catch(() => null),
    Promise.all(WARDROBE.map(w => catalogs.wardrobeCatalog(w.type).then(list => [w.type, list] as const).catch(() => [w.type, []] as const))),
    // Which items material storage takes (crafting parts like insignias don't go in)
    api.get<{ items: number[] }[]>('/materials?ids=all').then(cats => new Set(cats.flatMap(c => c.items))).catch(() => null),
  ]);
  const items = Object.fromEntries(itemList.map(i => [i.id, i]));
  const uses = (usesModule.default || usesModule) as ItemUses;

  const tradeable = itemList.filter(i => !bound(i) && !(i.flags || []).includes('NoSell')).map(i => i.id);
  type RawPrice = { id: number; buys?: { unit_price: number }; sells?: { unit_price: number } };
  const priceList = await api.getMany<RawPrice>('/commerce/prices', tradeable).catch(() => []);
  const prices = Object.fromEntries(priceList.map(p => [p.id, { buy: p.buys?.unit_price || 0, sell: p.sells?.unit_price || 0 }]));

  // Collections that ask for these items (or their skins), with names and which step is which
  const achIds = new Set<number>();
  itemList.forEach(i => {
    (uses.items[i.id] || []).forEach(a => achIds.add(a));
    if (i.default_skin) (uses.skins[i.default_skin] || []).forEach(a => achIds.add(a));
  });
  const achList = await api.getMany<AchievementDef>('/achievements', [...achIds]).catch(() => []);
  const achievements = Object.fromEntries(achList.map(a => [a.id, a]));

  // Item id → the wardrobe entries it unlocks
  const unlocks: InventoryInfo['unlocks'] = {};
  wardrobe.forEach(([type, list]) => list.forEach(e => (e.items || []).forEach(id => {
    (unlocks[id] ||= []).push({ type: type as WardrobeType, id: e.id, name: e.name });
  })));

  return {
    items, prices, uses, achievements, unlocks, skins, storable,
    progress: progressList && Object.fromEntries(progressList.map(p => [p.id, p])),
  };
}

/** Recipes the item goes into, as output item names (one item at a time, on request). */
export async function recipesUsing(api: Gw2Api, itemId: number): Promise<{ total: number; names: string[] }> {
  const ids = await api.get<number[]>(`/recipes/search?input=${itemId}`);
  if (!ids.length) return { total: 0, names: [] };
  const recipes = await api.getMany<{ id: number; output_item_id: number }>('/recipes', ids.slice(0, 50));
  const outputs = await api.getMany<Item>('/items', recipes.map(r => r.output_item_id));
  const names = Object.fromEntries(outputs.map(i => [i.id, i.name]));
  return { total: ids.length, names: [...new Set(recipes.map(r => names[r.output_item_id]).filter(Boolean))] };
}
