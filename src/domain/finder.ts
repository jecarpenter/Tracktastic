import type { AccountSnapshot, Item } from './model';

// Finding an item anywhere on the account: every bag, the bank, storage, and what each character wears.

/** One place an item sits. `place` is a character or a storage area; `detail` narrows it down. */
export interface ItemLocation { place: string; detail: string; count: number; equipped?: boolean }

export const MATERIAL_STORAGE = 'Material storage';
export const LEGENDARY_ARMORY = 'Legendary Armory';

const SLOT_NAMES: Record<string, string> = {
  WeaponA1: 'Weapon set 1, main hand', WeaponA2: 'Weapon set 1, off hand',
  WeaponB1: 'Weapon set 2, main hand', WeaponB2: 'Weapon set 2, off hand',
  WeaponAquaticA: 'Aquatic weapon 1', WeaponAquaticB: 'Aquatic weapon 2',
  HelmAquatic: 'Aquatic helm', Backpack: 'Back', Sickle: 'Harvesting tool', Axe: 'Logging tool', Pick: 'Mining tool',
};

/** An equipment slot as players say it: "WeaponA1" → "Weapon set 1, main hand", "Ring2" → "Ring 2". */
export function slotName(slot: string): string {
  return SLOT_NAMES[slot] || slot.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/ ([A-Z])(?=[a-z])/g, (_, c: string) => ' ' + c.toLowerCase());
}

/** Item id → every place it sits on the account, with how many. */
export function itemLocations(account: AccountSnapshot | null): Map<number, ItemLocation[]> {
  const out = new Map<number, ItemLocation[]>();
  const add = (id: number, loc: ItemLocation) => {
    const list = out.get(id) || [];
    const same = list.find(l => l.place === loc.place && l.detail === loc.detail);
    if (same) same.count += loc.count; else { list.push(loc); out.set(id, list); }
  };
  if (!account) return out;

  // Bags, bank tabs and shared slots, as laid out in game
  Object.entries(account.bags || {}).forEach(([place, bags]) => bags.forEach(bag => bag.slots.forEach(slot => {
    if (slot) add(slot.id, { place, detail: place === 'Shared slots' ? '' : bag.label, count: slot.count });
  })));
  (account.stacks || []).filter(s => s.where === MATERIAL_STORAGE)
    .forEach(s => add(s.id, { place: MATERIAL_STORAGE, detail: '', count: s.count }));
  (account.equipped || []).forEach(e => add(e.id, {
    place: e.character,
    detail: `${e.inTemplate ? 'Equipment template' : 'Equipped'} · ${slotName(e.slot)}${e.fromArmory ? ' (from the armory)' : ''}`,
    count: 1,
    equipped: true,
  }));
  account.armory?.forEach(id => add(id, { place: LEGENDARY_ARMORY, detail: '', count: 1 }));
  return out;
}

export interface FoundItem { id: number; item?: Item; total: number; locations: ItemLocation[] }

/**
 * Items whose name has every word of the query, optionally only those at one place. With no query
 * but a place, everything at that place. Names starting with the query come first, then A–Z.
 */
export function findItems(
  locations: Map<number, ItemLocation[]>, items: Record<number, Item>, query: string, place = '',
): FoundItem[] {
  const q = query.trim().toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);
  if (!words.length && !place) return [];
  const found: FoundItem[] = [];
  locations.forEach((locs, id) => {
    const item = items[id];
    const name = (item?.name || '').toLowerCase();
    if (words.length && !(String(id) === q || words.every(w => name.includes(w)))) return;
    const here = place ? locs.filter(l => l.place === place) : locs;
    if (!here.length) return;
    found.push({ id, item, total: here.reduce((n, l) => n + l.count, 0), locations: here });
  });
  const rank = (f: FoundItem) => (q && (f.item?.name || '').toLowerCase().startsWith(q) ? 0 : 1);
  return found.sort((a, b) => rank(a) - rank(b) || (a.item?.name || '').localeCompare(b.item?.name || ''));
}
