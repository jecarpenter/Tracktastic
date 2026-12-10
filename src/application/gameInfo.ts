import type { Gw2Api } from './ports';

// Names and icons the profile page shows: professions, specializations and stat combinations.
// None of it changes between visits, so each is fetched once.

export interface Profession { id: string; name: string; icon: string; icon_big?: string; specializations?: number[] }
export interface Specialization {
  id: number; name: string; profession: string; elite: boolean; icon: string;
  background?: string; profession_icon?: string; profession_icon_big?: string;
}
export interface Currency { id: number; name: string; icon: string }
/** How to craft an item: who can, at what rating, from what, and whether the recipe must be learned first. */
export interface CraftInfo {
  id: number;
  disciplines: string[];
  rating: number;
  /** How many one craft makes. */
  makes: number;
  ingredients: { id: number; count: number; currency?: boolean }[];
  /** The recipe comes from a recipe sheet, not from reaching the rating. */
  sheet: boolean;
}
interface RawRecipe {
  id: number; disciplines: string[]; min_rating: number; output_item_count: number; flags?: string[];
  ingredients: { item_id?: number; id?: number; type?: string; count: number }[];
}

/** A by-id cache in front of a list endpoint; ids it couldn't find are remembered as missing. */
function cachedMany<K extends number | string, T extends { id: K }>(api: Gw2Api, path: string) {
  const cache = new Map<K, T | null>();
  return async (ids: K[]): Promise<Record<K, T>> => {
    const missing = [...new Set(ids)].filter(id => !cache.has(id));
    if (missing.length) {
      const got = await api.getMany<T>(path, missing);
      got.forEach(x => cache.set(x.id, x));
      missing.forEach(id => { if (!cache.has(id)) cache.set(id, null); });
    }
    return Object.fromEntries(ids.flatMap(id => { const x = cache.get(id); return x ? [[id, x]] : []; })) as Record<K, T>;
  };
}

export function createGameInfo(api: Gw2Api) {
  let professions: Promise<Record<string, Profession>> | null = null;
  const crafts = new Map<number, Promise<CraftInfo | null>>();
  let currencies: Promise<Record<number, Currency>> | null = null;
  return {
    /** Every profession by id ("Guardian"), with its icons. */
    professions: () => (professions ||= api.get<Profession[]>('/professions?ids=all')
      .then(list => Object.fromEntries(list.map(p => [p.id, p])))
      .catch(e => { professions = null; throw e; })),
    /** Every wallet currency by id, with its name and icon. */
    currencies: () => (currencies ||= api.get<Currency[]>('/currencies?ids=all')
      .then(list => Object.fromEntries(list.map(c => [c.id, c])))
      .catch(e => { currencies = null; throw e; })),
    specializations: cachedMany<number, Specialization>(api, '/specializations'),
    /** Stat combinations by id, named as the game names them ("Berserker's"). */
    /** The crafting recipe that makes an item, or null if none does. */
    craftInfo: (itemId: number): Promise<CraftInfo | null> => {
      if (!crafts.has(itemId)) {
        crafts.set(itemId, api.get<number[]>(`/recipes/search?output=${itemId}`)
          .then(ids => (ids.length ? api.get<RawRecipe>(`/recipes/${ids[0]}?v=latest`) : null))
          .then((r): CraftInfo | null => (r ? {
            id: r.id, disciplines: r.disciplines, rating: r.min_rating, makes: r.output_item_count || 1,
            sheet: !!r.flags?.includes('LearnedFromItem'),
            // Guild upgrades only matter to guild halls; currencies (rare) are noted as such
            ingredients: r.ingredients.filter(i => i.type !== 'GuildUpgrade')
              .map(i => ({ id: i.item_id ?? i.id ?? 0, count: i.count, ...(i.type === 'Currency' && { currency: true }) })),
          } : null))
          .catch(() => { crafts.delete(itemId); return null; }));
      }
      return crafts.get(itemId)!;
    },
  };
}

export type GameInfo = ReturnType<typeof createGameInfo>;
