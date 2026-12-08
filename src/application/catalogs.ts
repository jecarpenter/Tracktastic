import type { AchievementDef, Item, WardrobeType } from '@/domain/model';
import type { PointsTable } from '@/domain/points';
import type { MapIndex, MapInfo } from '@/domain/maps';
import type { ConsumableOption, RelicOption, SpecOption, UnlockCatalog } from '@/domain/builds';
import { stripTags } from '@/domain/text';
import { BUILD_KIT_VERSION, CONSUMABLES, RELIC_SETS } from '@/content/buildKit';
import { wardrobeCollection, WARDROBE } from '@/content/wardrobe';
import { cachedLoader, peekCached } from './cache';
import type { Gw2Api, KeyValueStore } from './ports';

// Reference data the pages browse: loaded from the API once and kept for a week, because some of
// it takes dozens of requests to build.

// ----- achievements: groups, categories and a searchable index -----

export interface AchievementCategory { id: number; name: string; icon?: string; achievements: number[] }
export interface AchievementCatalog {
  groups: { id: string; name: string; categories: number[] }[];
  categories: Record<number, AchievementCategory>;
}
export interface IndexedAchievement { id: number; name: string; requirement: string; category: number }

// ----- wardrobe -----

/** One catalog entry as the wardrobe list shows it. */
export interface WardrobeEntry { id: number; name: string; icon?: string; color?: string; tag?: string; hint?: string; items?: number[]; achievements?: number[] }

const SLOT: Record<string, string> = { HeldItem: 'Held item', Chair: 'Chair', Music: 'Instrument', Tonic: 'Tonic', Misc: 'Toy' };
const MOUNT: Record<string, string> = { roller_beetle: 'Roller beetle', turtle: 'Siege turtle' };
const cap = (s?: string) => s && s[0].toUpperCase() + s.slice(1);

interface RawWardrobe {
  id: number; name: string; icon?: string; mount?: string; slot?: string; unlock_details?: string;
  cloth?: { rgb: number[] }; base_rgb?: number[]; categories?: string[]; description?: string;
  unlock_items?: number[]; item_id?: number; unlock_item?: number; item?: number;
  achievement?: number; achievements?: number[]; ap_required?: number;
  type?: string; flags?: string[]; details?: { type?: string; weight_class?: string };
}

const RENDER = 'https://render.guildwars2.com/file/';
/** Skins are kept with short icon paths (there are thousands); this turns any entry's icon into a URL. */
export const wardrobeIcon = (e: { icon?: string }) => (e.icon && !e.icon.startsWith('http') ? `${RENDER}${e.icon}.png` : e.icon);
const SKIN_KINDS = new Set(['Armor', 'Weapon', 'Back']);
const WEAPON: Record<string, string> = { LongBow: 'Longbow', ShortBow: 'Short bow', Harpoon: 'Spear', Speargun: 'Harpoon gun' };

function trimWardrobe(type: WardrobeType, x: RawWardrobe): WardrobeEntry {
  // Some names carry the game's colour markup, like "<c=#c7815d>Ultimate Dominator</c>"
  const e: WardrobeEntry = { id: x.id, name: stripTags(x.name), icon: x.icon };
  if (type === 'skins') {
    e.icon = x.icon?.replace(RENDER, '').replace(/.png$/, '');
    const d = x.details || {};
    e.tag = x.type === 'Back' ? 'Back' : x.type === 'Armor' ? [d.weight_class === 'Clothing' ? 'Town' : d.weight_class, d.type === 'HelmAquatic' ? 'aquatic helm' : d.type?.toLowerCase()].filter(Boolean).join(' ') : WEAPON[d.type || ''] || d.type;
  }
  if (type === 'mountSkins') e.tag = MOUNT[x.mount || ''] || cap(x.mount);
  if (type === 'novelties') e.tag = SLOT[x.slot || ''] || x.slot;
  if (type === 'finishers') e.hint = stripTags(x.unlock_details).slice(0, 160);
  if (type === 'jadebots') e.hint = stripTags(x.description).slice(0, 160);
  if (type === 'titles') {
    const ach = x.achievements?.length ? x.achievements : x.achievement ? [x.achievement] : [];
    if (ach.length) e.achievements = ach;
    if (x.ap_required) e.hint = `Reach ${x.ap_required.toLocaleString('en-US')} achievement points`;
  }
  if (type === 'dyes') { e.color = `rgb(${(x.cloth?.rgb || x.base_rgb || [0, 0, 0]).join(',')})`; e.tag = x.categories?.[2]; delete e.icon; }
  // The items that unlock it, so the inventory page can tell an unused unlock from a spare one
  const items = [...(x.unlock_items || []), x.item_id, x.unlock_item, x.item].filter((n): n is number => !!n);
  if (items.length) e.items = items;
  return e;
}
const WARDROBE_VERSION = 5;

// ----- masteries -----

export interface MasteryLevel { name: string; description?: string; icon?: string; points?: number }
export type MasteryDetails = Record<number, { requirement?: string; levels: MasteryLevel[] }>;

// ----- the factory -----

export function createCatalogs(api: Gw2Api, store: KeyValueStore) {
  const achievementCatalog = cachedLoader(store, 'catalog', async (): Promise<AchievementCatalog> => {
    const [groups, categories] = await Promise.all([
      api.get<{ id: string; name: string; order: number; categories: number[] }[]>('/achievements/groups?ids=all'),
      api.get<{ id: number; name: string; icon?: string; achievements: (number | { id: number })[] }[]>('/achievements/categories?ids=all'),
    ]);
    return {
      groups: groups.sort((a, b) => a.order - b.order).map(g => ({ id: g.id, name: g.name, categories: g.categories })),
      categories: Object.fromEntries(categories.map(c => [c.id, {
        id: c.id, name: c.name, icon: c.icon, achievements: c.achievements.map(a => (typeof a === 'object' ? a.id : a)),
      }])),
    };
  });

  /** Every categorised achievement, for search. `onProgress` gets 0..1 while it builds. */
  const achievementIndex = cachedLoader(store, 'achIndex', async (onProgress?: (p: number) => void): Promise<IndexedAchievement[]> => {
    const catalog = await achievementCatalog();
    const categoryOf: Record<number, number> = {};
    Object.values(catalog.categories).forEach(c => c.achievements.forEach(id => { categoryOf[id] ??= c.id; }));
    const ids = Object.keys(categoryOf).map(Number);
    const chunks: number[][] = [];
    for (let i = 0; i < ids.length; i += 200) chunks.push(ids.slice(i, i + 200));
    let done = 0;
    const pages = await Promise.all(chunks.map(chunk => api.getMany<AchievementDef>('/achievements', chunk).then(page => {
      onProgress?.(++done / chunks.length);
      return page;
    })));
    return pages.flat().map(a => ({
      id: a.id,
      name: a.name,
      requirement: (a.requirement || a.description || '').replace(/\s+/g, ' ').slice(0, 160),
      category: categoryOf[a.id],
    }));
  });

  const MAP_TYPES = new Set(['Public', 'Center', 'RedHome', 'BlueHome', 'GreenHome', 'EdgeOfTheMists']);
  interface RawMap { id: number; name: string; type: string; region_name?: string; continent_id?: number; region_id?: number; default_floor: number; floors?: number[] }
  interface MapDetail { sectors?: Record<string, { name: string }>; points_of_interest?: Record<string, { name: string }> }
  interface FloorDetail { regions?: Record<string, { maps?: Record<string, MapDetail> }> }

  /** Map names plus the named areas in each, for placing objectives on maps. */
  const mapIndex = cachedLoader(store, 'mapIndex', async (onProgress?: (p: number) => void): Promise<MapIndex> => {
    // The main Tyria floor is one large request that holds most maps' details (85 of ~115), so
    // start it alongside the map list rather than asking for those maps one at a time
    const tyriaFloor = api.get<FloorDetail>('/continents/1/floors/1').catch((): FloorDetail => ({ regions: {} }));
    const ids = await api.get<number[]>('/maps');
    const all = (await api.getMany<RawMap>('/maps', ids))
      .filter(m => MAP_TYPES.has(m.type) && m.name?.trim())
      .map(m => ({ ...m, name: m.name.replace(/\s*\(Public\)$/, '') }));

    // One entry per map name: some maps exist twice, like "Lake Doric" and "Lake Doric (Public)"
    const byName = new Map<string, RawMap>();
    all.sort((a, b) => a.id - b.id).forEach(m => { if (!byName.has(m.name)) byName.set(m.name, m); });
    const maps = [...byName.values()];

    // Map id → its details on the Tyria floor, filed under whichever region the world map uses
    const onTyria = new Map<number, MapDetail>();
    Object.values((await tyriaFloor).regions || {}).forEach(r => Object.entries(r.maps || {}).forEach(([id, d]) => onTyria.set(Number(id), d)));

    // Maps on that floor come straight from it, with no request of their own. For the rest, the map
    // list's floor and region don't always match where the world map files a map, so try each of
    // its floors in turn. Asking for floor 1 of a map that floor doesn't hold always fails, so
    // that try is skipped. These run 24 at a time: the API speaks HTTP/2, so the browser sends
    // them together over one connection.
    let done = 0;
    const details = await pool(maps, 24, async m => {
      try {
        if (m.continent_id == null || m.region_id == null) return null;
        const floors = [m.default_floor, ...(m.floors || []).filter(f => f !== m.default_floor)];
        for (const f of floors) {
          if (m.continent_id === 1 && f === 1) {
            if (onTyria.has(m.id)) return onTyria.get(m.id)!;
            continue;
          }
          const d = await api.get<MapDetail>(`/continents/${m.continent_id}/floors/${f}/regions/${m.region_id}/maps/${m.id}`).catch(() => null);
          if (d) return d;
        }
        // Last resort: the world map may file it on floor 1 even when its own floors don't list it
        return m.continent_id === 1 ? onTyria.get(m.id) || null : null;
      } finally {
        onProgress?.(++done / maps.length);
      }
    });
    const areas: [string, number][] = [];
    details.forEach((d, i) => {
      if (!d) return;
      const names = new Set([
        ...Object.values(d.sectors || {}).map(s => s.name),
        ...Object.values(d.points_of_interest || {}).map(p => p.name),
      ]);
      names.forEach(n => n && areas.push([n, maps[i].id]));
    });
    return {
      maps: maps.map((m): MapInfo => ({ id: m.id, name: m.name, region: m.region_name || '' })).sort((a, b) => a.name.localeCompare(b.name)),
      areas,
    };
  });

  /** Level names, descriptions and point costs for every mastery track. */
  const masteryDetails = cachedLoader(store, 'masteryDetails', async (): Promise<MasteryDetails> => {
    const list = await api.get<{ id: number; requirement?: string; levels: { name: string; description?: string; icon?: string; point_cost?: number }[] }[]>('/masteries?ids=all');
    return Object.fromEntries(list.map(m => [m.id, {
      requirement: m.requirement,
      levels: m.levels.map(l => ({ name: l.name, description: l.description, icon: l.icon, points: l.point_cost })),
    }]));
  });

  /** Relics, elite specs and consumables a build kit can pick from. */
  const unlockCatalog = cachedLoader(store, 'unlockCatalog', async (): Promise<UnlockCatalog> => {
    const consumableIds = Object.values(CONSUMABLES).flat();
    type RawProfession = { id: string; name: string; icon?: string; specializations: number[]; weapons: Record<string, { specialization?: number }>; training: { id: number; name: string; category: string }[] };
    type RawRecipe = { id: number; min_rating: number; disciplines: string[]; flags?: string[] };
    const [sets, professions, recipes] = await Promise.all([
      api.getMany<AchievementDef>('/achievements', RELIC_SETS),
      api.get<RawProfession[]>('/professions?ids=all&v=latest'),
      api.getMany<RawRecipe>('/recipes', consumableIds.map(c => c[1])),
    ]);

    const relicItemIds = sets.flatMap(s => (s.bits || []).filter(b => b.type === 'Item' && b.id).map(b => b.id!));
    const eliteIds = professions.flatMap(p => p.specializations);
    const [relicItems, consumableItems, specs] = await Promise.all([
      api.getMany<Item>('/items', relicItemIds),
      api.getMany<Item>('/items', consumableIds.map(c => c[0])),
      api.getMany<{ id: number; name: string; profession: string; elite: boolean; icon?: string }>('/specializations', eliteIds),
    ]);
    const itemById = Object.fromEntries([...relicItems, ...consumableItems].map(i => [i.id, i]));
    const recipeById = Object.fromEntries(recipes.map(r => [r.id, r]));

    const order = (id: number) => RELIC_SETS.indexOf(id);
    const relics = sets.sort((a, b) => order(a.id) - order(b.id)).flatMap(set => (set.bits || []).flatMap((b, bit): RelicOption[] => {
      const item = b.id != null ? itemById[b.id] : undefined;
      return item ? [{
        key: `${set.id}:${bit}`, ach: set.id, bit, set: set.name.replace(/^Relics—/, ''),
        name: item.name, icon: item.icon, effect: stripTags(item.description), hint: b.text || '',
      }] : [];
    }));

    const eliteSpecs = professions.flatMap(p => p.training
      .filter(t => t.category === 'EliteSpecializations')
      .map((t): SpecOption => {
        const spec = specs.find(s => s.elite && s.profession === p.id && s.name === t.name);
        const weapons = spec ? Object.entries(p.weapons).filter(([, w]) => w.specialization === spec.id).map(([w]) => w) : [];
        return { training: t.id, name: t.name, profession: p.name, icon: spec?.icon || p.icon, weapons };
      }));

    const consumables = Object.entries(CONSUMABLES).flatMap(([group, list]) => list.flatMap(([id, recipeId]): ConsumableOption[] => {
      const item = itemById[id];
      const recipe = recipeById[recipeId];
      return item ? [{
        id, group, name: item.name, icon: item.icon,
        effect: stripTags(item.details?.description || item.description),
        recipe: recipe && {
          id: recipe.id, rating: recipe.min_rating, disciplines: recipe.disciplines,
          learned: (recipe.flags || []).includes('LearnedFromItem'),
        },
      }] : [];
    }));
    return { relics, specs: eliteSpecs, consumables };
  }, { version: BUILD_KIT_VERSION });

  /** Every entry of one wardrobe collection, by name. */
  const wardrobeLoaders = Object.fromEntries(WARDROBE.map(w => [w.type, cachedLoader(store, `catalog:${w.type}`, async () => {
    const path = wardrobeCollection(w.type).catalogPath;
    // The skins list is too long for ids=all, so it comes in pages; only armor, weapon and back skins the wardrobe shows
    const raw = w.type === 'skins'
      ? (await api.getMany<RawWardrobe>(path, await api.get<number[]>(path))).filter(x => SKIN_KINDS.has(x.type || '') && (x.flags || []).includes('ShowInWardrobe'))
      : await api.get<RawWardrobe[]>(`${path}?ids=all`);
    // Unreleased entries come through with placeholder names like "((208738))"
    return raw.filter(x => x.name && !/^\(\(\d+\)\)$/.test(x.name.trim()) && !(w.type === 'dyes' && x.id === 1))
      .map(x => trimWardrobe(w.type, x))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, { version: WARDROBE_VERSION })])) as Record<WardrobeType, () => Promise<WardrobeEntry[]>>;

  // Entry counts per wardrobe collection, read once from the cache and updated as catalogs load.
  // The object is replaced on change so the UI can subscribe to it (see wardrobeTotals below).
  let totals: Partial<Record<WardrobeType, number>> | null = null;
  const totalsListeners = new Set<() => void>();
  const currentTotals = () => (totals ??= Object.fromEntries(WARDROBE
    .map(w => [w.type, peekCached<WardrobeEntry[]>(store, `catalog:${w.type}`, WARDROBE_VERSION)?.length || 0])
    .filter(([, n]) => n)));
  const wardrobeCatalog = async (type: WardrobeType) => {
    const list = await wardrobeLoaders[type]();
    if (currentTotals()[type] !== list.length) {
      totals = { ...currentTotals(), [type]: list.length };
      totalsListeners.forEach(l => l());
    }
    return list;
  };

  /** What every achievement is worth, for adding up the account's score (only those worth points are kept). */
  const pointsTable = cachedLoader(store, 'achPoints', async (): Promise<PointsTable> => {
    const ids = await api.get<number[]>('/achievements');
    type Raw = { id: number; tiers?: { count: number; points: number }[]; flags?: string[]; point_cap?: number };
    const list = await api.getMany<Raw>('/achievements', ids);
    const table: PointsTable = {};
    list.forEach(a => {
      const tiers = (a.tiers || []).filter(t => t.points).map((t): [number, number] => [t.count, t.points]);
      if (!tiers.length) return;
      const repeatable = (a.flags || []).includes('Repeatable');
      table[a.id] = repeatable ? { tiers, repeatable, cap: a.point_cap } : { tiers };
    });
    return table;
  });

  return {
    achievementCatalog,
    pointsTable,
    achievementIndex,
    mapIndex,
    masteryDetails,
    unlockCatalog,
    wardrobeCatalog,
    /** How many entries each wardrobe collection has, for those loaded so far. Same object until one changes. */
    wardrobeTotals: currentTotals,
    /** Calls back whenever wardrobeTotals changes; returns the unsubscribe. */
    subscribeWardrobeTotals: (listener: () => void) => { totalsListeners.add(listener); return () => { totalsListeners.delete(listener); }; },
  };
}

export type Catalogs = ReturnType<typeof createCatalogs>;

/** Runs `fn` over items with at most `size` at once. A failed item becomes null. */
async function pool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<(R | null)[]> {
  const out: (R | null)[] = [];
  let i = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (i < items.length) { const n = i++; out[n] = await fn(items[n]).catch(() => null); }
  }));
  return out;
}
