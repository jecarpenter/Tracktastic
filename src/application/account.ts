import type {
  AccountSnapshot, AchievementDef, AchievementProgress, Bag, BagSlot, BitNames, CharacterSummary, EquippedItem, Stack, WardrobeType,
} from '@/domain/model';
import { REQUIRED_PERMISSIONS } from '@/content/permissions';
import { WARDROBE } from '@/content/wardrobe';
import type { Gw2Api } from './ports';

/** Achievement definitions plus a display name for every collection step. */
export async function loadDefinitions(api: Gw2Api, ids: number[]): Promise<{ defs: Record<number, AchievementDef>; bitNames: BitNames }> {
  const list = await api.getMany<AchievementDef>('/achievements', ids);
  const defs = Object.fromEntries(list.map(a => [a.id, a]));

  const itemIds: number[] = [], skinIds: number[] = [];
  list.forEach(a => (a.bits || []).forEach(b => {
    if (b.type === 'Item' && b.id) itemIds.push(b.id);
    if (b.type === 'Skin' && b.id) skinIds.push(b.id);
  }));
  type Named = { id: number; name: string };
  const [items, skins] = await Promise.all([api.getMany<Named>('/items', itemIds), api.getMany<Named>('/skins', skinIds)]);
  const names: Record<string, Record<number, string>> = {
    Item: Object.fromEntries(items.map(i => [i.id, i.name])),
    Skin: Object.fromEntries(skins.map(s => [s.id, s.name])),
  };

  const bitNames: BitNames = {};
  list.forEach(a => (a.bits || []).forEach((b, i) => {
    const looked = b.id != null ? names[b.type]?.[b.id] : undefined;
    bitNames[`${a.id}:${i}`] = {
      name: looked || b.text || `${b.type} #${b.id}`,
      hint: looked && b.text ? b.text : '',
    };
  }));
  return { defs, bitNames };
}

// Raw API shapes, only the fields read below
export interface RawSlot { id: number; count: number; binding?: string; skin?: number }
export interface RawCharacter {
  name: string; profession: string; level: number;
  race?: string; gender?: string; age?: number; deaths?: number; created?: string; title?: number;
  crafting?: CharacterSummary['crafting'];
  active_build_tab?: number;
  build_tabs?: { tab: number; is_active?: boolean; build?: { name?: string; specializations?: ({ id: number | null } | null)[] } }[];
  bags?: ({ id: number; size: number; inventory?: (RawSlot | null)[] } | null)[];
  training?: { id: number; done: boolean }[];
  /** Needs the "builds" permission. */
  equipment?: {
    id: number; slot?: string; location?: string; tabs?: number[];
    upgrades?: number[]; infusions?: number[]; skin?: number; stats?: { id: number };
  }[];
  active_equipment_tab?: number;
}

/** The specialization ids slotted in a build tab. */
const tabSpecIds = (tab?: { build?: { specializations?: ({ id: number | null } | null)[] } }) =>
  (tab?.build?.specializations || []).flatMap(s => (s?.id ? [s.id] : []));

/** The character for the profile page: who it is, its build and what it's wearing now. */
export function characterSummary(c: RawCharacter): CharacterSummary {
  const tab = c.build_tabs?.find(t => t.is_active) || c.build_tabs?.find(t => t.tab === c.active_build_tab);
  const specs = tabSpecIds(tab);
  // Worn now: equipped (or equipped from the armory), and for templates, the active one
  const worn = c.equipment?.filter(e => e.id && e.slot && (e.location
    ? e.location === 'Equipped' || e.location === 'EquippedFromLegendaryArmory'
    : !e.tabs || c.active_equipment_tab == null || e.tabs.includes(c.active_equipment_tab)));
  return {
    name: c.name, profession: c.profession, level: c.level, crafting: c.crafting || [],
    race: c.race, gender: c.gender, age: c.age, deaths: c.deaths, created: c.created, title: c.title,
    build: tab ? { name: tab.build?.name || '', specs } : null,
    gear: worn ? worn.map(e => ({
      slot: e.slot!, id: e.id,
      ...(e.upgrades?.length && { upgrades: e.upgrades }),
      ...(e.infusions?.length && { infusions: e.infusions }),
      ...(e.stats?.id && { statsId: e.stats.id }),
      ...(e.skin && { skin: e.skin }),
    })) : null,
  };
}

/** Gear on each character or in its templates; items that only sit in the Legendary Armory are left out. */
export function equippedItems(chars: RawCharacter[] | null): EquippedItem[] | null {
  if (!chars?.some(c => c.equipment)) return null;
  return chars.flatMap(c => (c.equipment || [])
    .filter(e => e.id && e.location !== 'LegendaryArmory')
    .map((e): EquippedItem => ({
      id: e.id,
      character: c.name,
      slot: e.slot || '',
      ...(e.location === 'Armory' && { inTemplate: true }),
      ...(e.location === 'EquippedFromLegendaryArmory' && { fromArmory: true }),
    })));
}

/**
 * Elite specs slotted in any of a character's build templates, by training id. Slotting one needs it
 * unlocked, and the API's training lists have come back empty since late 2026, so this is the
 * evidence left that a character has trained it.
 */
export async function slottedEliteSpecs(api: Gw2Api, chars: RawCharacter[]): Promise<Record<number, string[]>> {
  const byChar = chars.map(c => ({ name: c.name, ids: [...new Set((c.build_tabs || []).flatMap(tabSpecIds))] }));
  const ids = [...new Set(byChar.flatMap(c => c.ids))];
  if (!ids.length) return {};
  type RawSpec = { id: number; name: string; profession: string; elite: boolean };
  type RawProfession = { id: string; training?: { id: number; name: string; category: string }[] };
  const [specs, professions] = await Promise.all([
    api.getMany<RawSpec>('/specializations', ids).catch(() => [] as RawSpec[]),
    api.get<RawProfession[]>('/professions?ids=all').catch(() => [] as RawProfession[]),
  ]);
  // A spec and its training share a name within the profession
  const training = new Map(professions.flatMap(p => (p.training || []).filter(t => t.category === 'EliteSpecializations').map(t => [`${p.id}:${t.name}`, t.id] as const)));
  const elite = new Map(specs.filter(s => s.elite).map(s => [s.id, training.get(`${s.profession}:${s.name}`)]));
  const out: Record<number, string[]> = {};
  byChar.forEach(c => c.ids.forEach(id => { const t = elite.get(id); if (t && !(out[t] ||= []).includes(c.name)) out[t].push(c.name); }));
  return out;
}

/**
 * Fills in each worn piece's rarity, stat combination and type, so a build can be checked against it
 * without looking items up again. Lookups that fail leave the pieces as they were.
 */
export async function describeGear(api: Gw2Api, chars: CharacterSummary[]): Promise<void> {
  const pieces = chars.flatMap(c => c.gear || []);
  if (!pieces.length) return;
  type RawItem = { id: number; rarity: string; details?: { type?: string; infix_upgrade?: { id: number } } };
  const items = new Map((await api.getMany<RawItem>('/items', [...new Set(pieces.map(p => p.id))]).catch(() => [])).map(i => [i.id, i]));
  const statIds = [...new Set(pieces.flatMap(p => { const id = p.statsId || items.get(p.id)?.details?.infix_upgrade?.id; return id ? [id] : []; }))];
  const stats = new Map((statIds.length ? await api.getMany<{ id: number; name: string }>('/itemstats', statIds).catch(() => []) : []).map(s => [s.id, s.name]));
  pieces.forEach(p => {
    const item = items.get(p.id);
    if (!item) return;
    p.rarity = item.rarity;
    if (item.details?.type) p.type = item.details.type;
    const name = stats.get(p.statsId || item.details?.infix_upgrade?.id || 0);
    if (name) p.stats = name;
  });
}

const BANK_TAB = 30;
const toSlot = (s: RawSlot | null): BagSlot | null => (s?.id && s.count ? { id: s.id, count: s.count, binding: s.binding || '' } : null);

/** Each character's bags, the bank (split into its 30-slot tabs) and the shared slots, in game order. */
export function bagLayout(chars: RawCharacter[] | null, bank: (RawSlot | null)[] | null, shared: (RawSlot | null)[] | null): Record<string, Bag[]> {
  const out: Record<string, Bag[]> = {};
  (chars || []).forEach(c => {
    const list = (c.bags || []).flatMap((b, i): Bag[] => (b
      ? [{ label: `Bag ${i + 1}`, itemId: b.id, slots: Array.from({ length: b.size }, (_, n) => toSlot(b.inventory?.[n] ?? null)) }]
      : []));
    if (list.length) out[c.name] = list;
  });
  if (bank?.length) {
    out.Bank = Array.from({ length: Math.ceil(bank.length / BANK_TAB) }, (_, t) => ({
      label: `Bank tab ${t + 1}`, slots: bank.slice(t * BANK_TAB, (t + 1) * BANK_TAB).map(toSlot),
    }));
  }
  if (shared?.length) out['Shared slots'] = [{ label: 'Shared slots', slots: shared.map(toSlot) }];
  return out;
}

/** Everything the tracker reads from the player's account. Sections the key can't see stay null. */
export async function syncAccount(api: Gw2Api, key: string, achievementIds: number[]): Promise<AccountSnapshot> {
  const token = await api.getWithKey<{ name: string; permissions?: string[] }>('/tokeninfo', key);
  const perms = new Set(token.permissions || []);
  const missing = REQUIRED_PERMISSIONS.filter(p => !perms.has(p));
  const canInv = perms.has('inventories');
  const get = <T,>(path: string) => api.getWithKey<T>(path, key);
  const optional = <T,>(path: string) => get<T>(path).catch(() => null);
  const when = <T,>(cond: boolean, load: () => Promise<T>) => (cond ? load() : Promise.resolve(null));

  const [progress, wallet, materials, bank, shared, chars, info, armory, mounts, recipes, masteries, masteryPoints, wardrobe, dailyCrafted] = await Promise.all([
    when(perms.has('progression') && achievementIds.length > 0, () => api.getManyWithKey<AchievementProgress>('/account/achievements', achievementIds, key)),
    when(perms.has('wallet'), () => get<{ id: number; value: number }[]>('/account/wallet')),
    when(canInv, () => get<RawSlot[]>('/account/materials')),
    when(canInv, () => get<(RawSlot | null)[]>('/account/bank')),
    when(canInv, () => get<(RawSlot | null)[]>('/account/inventory')),
    // Bags need "inventories"; elite spec training needs "builds"
    when(perms.has('characters'), () => get<RawCharacter[]>('/characters?ids=all&v=latest')),
    // The account name and which expansions it owns
    optional<{ id?: string; name?: string; access?: string[]; created?: string; age?: number }>('/account?v=latest'),
    when(canInv && perms.has('unlocks'), () => get<{ id: number }[]>('/account/legendaryarmory').catch(() => [])),
    when(perms.has('unlocks'), () => get<string[]>('/account/mounts/types').catch(() => [])),
    when(perms.has('unlocks'), () => optional<number[]>('/account/recipes')),
    when(perms.has('progression'), () => optional<{ id: number; level?: number }[]>('/account/masteries')),
    when(perms.has('progression'), () => optional<{ totals?: { region: string; earned: number; spent: number }[] }>('/account/mastery/points')),
    // Wardrobe unlocks, one list of ids per collection (finishers come as { id })
    when(perms.has('unlocks'), async () => Object.fromEntries(await Promise.all(WARDROBE.map(w =>
      get<(number | { id: number })[]>(w.accountPath)
        .then(l => [w.type, new Set(l.map(x => (typeof x === 'object' ? x.id : x)))] as const)
        .catch(() => [w.type, null] as const)))) as Partial<Record<WardrobeType, Set<number> | null>>),
    // Time-gated crafts already made since the daily reset
    when(perms.has('progression'), () => optional<string[]>('/account/dailycrafting')),
  ]);

  // Elite spec training id → names of the characters that have it fully trained
  let specs: Record<number, string[]> | null = null;
  if (perms.has('builds') && chars) {
    specs = {};
    chars.forEach(c => (c.training || []).forEach(t => {
      if (t.done) (specs![t.id] ||= []).push(c.name);
    }));
  }

  // owned: item id → total held; stacks: every stack and where it sits; bags: the in-game layout
  let owned: Record<number, number> | null = null, stacks: Stack[] | null = null, bags: Record<string, Bag[]> | null = null;
  if (materials || bank || shared || (canInv && chars)) {
    bags = bagLayout(canInv ? chars : null, bank, shared);
    const o: Record<number, number> = {}, s: Stack[] = [];
    const add = (where: string) => (slot: RawSlot | null) => {
      if (!slot?.id || !slot.count) return;
      o[slot.id] = (o[slot.id] || 0) + slot.count;
      s.push({ id: slot.id, count: slot.count, where, binding: slot.binding || '', skin: slot.skin });
    };
    (materials || []).forEach(add('Material storage'));
    (bank || []).forEach(add('Bank'));
    (shared || []).forEach(add('Shared slots'));
    (chars || []).forEach(c => (c.bags || []).forEach(b => b && (b.inventory || []).forEach(add(c.name))));
    owned = o;
    stacks = s;
  }

  const characters = chars && chars.map(characterSummary);
  // Specs slotted in a build count as trained too, since the training lists can come back empty
  const [, slotted] = await Promise.all([
    characters && describeGear(api, characters),
    specs && chars ? slottedEliteSpecs(api, chars) : null,
  ]);
  if (specs && slotted) {
    Object.entries(slotted).forEach(([t, names]) => names.forEach(n => { if (!(specs![+t] ||= []).includes(n)) specs![+t].push(n); }));
  }

  return {
    // The account name (Name.1234); the key's own label only if the account couldn't be read
    name: info?.name || token.name,
    accountId: info?.id,
    created: info?.created,
    age: info?.age,
    missing,
    syncedAt: new Date(),
    progress: progress && Object.fromEntries(progress.map(p => [p.id, p])),
    wallet: wallet && Object.fromEntries(wallet.map(c => [c.id, c.value])),
    owned,
    stacks,
    bags,
    equipped: equippedItems(chars),
    armory: armory && new Set(armory.map(a => a.id)),
    mounts: mounts && new Set(mounts),
    recipes: recipes && new Set(recipes),
    specs,
    access: info?.access ? new Set(info.access) : null,
    characters,
    wardrobe,
    // Mastery id → number of levels trained (the API gives the 0-based index of the highest one)
    masteries: masteries && Object.fromEntries(masteries.map(m => [m.id, (m.level ?? -1) + 1])),
    // Region → { earned, spent }
    masteryPoints: masteryPoints?.totals ? Object.fromEntries(masteryPoints.totals.map(t => [t.region, t])) : null,
    dailyCrafted: dailyCrafted && new Set(dailyCrafted),
  };
}
