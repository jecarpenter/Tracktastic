// Where ascended gear comes from besides crafting: vendors that take currencies, and what each piece
// costs there. A build goal remembers the source picked for each piece, and the costs of those
// picks add up to one shopping list.

import type { GearUnlock, Goal, ProgressContext } from './model';

/** A currency in the wallet (coin counted in copper) or an item in storage. */
export type Cost = { currency: number; amount: number } | { item: number; amount: number } | { mark: true; amount: number };

/** How the vendors price pieces: armor by slot size, weapons by hands, trinkets by kind. */
export type PieceKey = 'small' | 'Helm' | 'Leggings' | 'Coat' | 'one' | 'off' | 'two' | 'Amulet' | 'Ring' | 'Accessory' | 'Back';

export interface AscendedSource {
  /** Stable number saved with the goal; 0 is kept for crafting. */
  n: number;
  name: string;
  vendor: string;
  where: string;
  /** Stat combinations sold: any, or these. */
  stats: 'any' | string[];
  cost: Partial<Record<PieceKey, Cost[]>>;
  /** What you need first, or anything else worth knowing. */
  note?: string;
}

const TWO_HANDED = new Set(['Greatsword', 'Hammer', 'LongBow', 'Rifle', 'ShortBow', 'Staff', 'Harpoon', 'Speargun', 'Trident']);
const SMALL_ARMOR = new Set(['Shoulders', 'Gloves', 'Boots']);

export function pieceKey(u: GearUnlock): PieceKey {
  const [kind] = u.type.split(':');
  if (u.type.includes(':')) return SMALL_ARMOR.has(kind) ? 'small' : (kind as PieceKey);
  if (['Amulet', 'Ring', 'Accessory', 'Back'].includes(kind)) return kind as PieceKey;
  if (TWO_HANDED.has(kind)) return 'two';
  return /2$/.test(u.slot) ? 'off' : 'one';
}

// Vendors trade Grandmaster Marks of the discipline that would craft the piece
const ARMOR_MARK: Record<string, number> = { Heavy: 80685, Medium: 80799, Light: 80857 };
const WEAPON_MARK: [number, string[]][] = [
  [80787, ['Axe', 'Dagger', 'Mace', 'Sword', 'Greatsword', 'Hammer', 'Harpoon', 'Shield']],
  [80746, ['LongBow', 'ShortBow', 'Pistol', 'Rifle', 'Speargun', 'Torch', 'Warhorn']],
  [80835, ['Scepter', 'Focus', 'Staff', 'Trident']],
];
export function markFor(u: GearUnlock): number | undefined {
  const [kind, weight] = u.type.split(':');
  return weight ? ARMOR_MARK[weight] : WEAPON_MARK.find(([, types]) => types.includes(kind))?.[0];
}

/** The vendors that sell this piece in its stats. */
export function sourcesFor(sources: AscendedSource[], u: GearUnlock): AscendedSource[] {
  const key = pieceKey(u);
  return sources.filter(s => s.cost[key]);
}

export const sellsStats = (s: AscendedSource, stats?: string) => s.stats === 'any' || !stats || s.stats.includes(stats);

/** What one piece costs at a vendor, with its Grandmaster Mark named. */
export function pieceCost(s: AscendedSource, u: GearUnlock): Cost[] {
  return (s.cost[pieceKey(u)] || []).map(c => ('mark' in c ? { item: markFor(u) || 0, amount: c.amount } : c));
}

export const sourceKey = (goal: Goal, u: GearUnlock) => `src:${goal.id}:${u.slot}`;

/** The source picked for a piece: a vendor, 'craft', or null when it's not been chosen and can't be crafted. */
export function chosenSource(ctx: ProgressContext, goal: Goal, u: GearUnlock, sources: AscendedSource[], craftable: boolean | undefined): AscendedSource | 'craft' | null {
  const n = ctx.manual[sourceKey(goal, u)];
  const picked = typeof n === 'number' && n > 0 ? sources.find(s => s.n === n) : undefined;
  if (picked && picked.cost[pieceKey(u)]) return picked;
  return craftable === false ? null : 'craft';
}

export interface ShoppingLine { kind: 'currency' | 'item'; id: number; need: number; have: number | null; for: string[] }

/** Everything the picked vendors want, added up, against what the account holds. */
export function shoppingList(ctx: ProgressContext, picks: { u: GearUnlock; label: string; cost: Cost[] }[]): ShoppingLine[] {
  const lines = new Map<string, ShoppingLine>();
  picks.forEach(({ label, cost }) => cost.forEach(c => {
    const kind = 'currency' in c ? 'currency' : 'item';
    const id = 'currency' in c ? c.currency : 'item' in c ? c.item : 0;
    const key = `${kind}:${id}`;
    const line = lines.get(key) || { kind, id, need: 0, have: null, for: [] };
    line.need += c.amount;
    if (!line.for.includes(label)) line.for.push(label);
    lines.set(key, line);
  }));
  const acc = ctx.account;
  return [...lines.values()].map(l => ({
    ...l,
    have: l.kind === 'currency' ? (acc?.wallet ? acc.wallet[l.id] || 0 : null) : (acc?.owned ? acc.owned[l.id] || 0 : null),
  }));
}

/** What a recipe takes, as far as the Trading Post list needs it. */
export interface RecipeLike { makes: number; ingredients: { id: number; count: number; currency?: boolean }[] }

export interface TradingPostList {
  /** Items to buy: sold on the Trading Post, with some still missing. */
  buy: ShoppingLine[];
  /** Needed but not sold there, and not crafted from things that are: currencies, drops, vendor items. Includes ones already collected. */
  other: ShoppingLine[];
  /** Items the account already holds enough of. */
  covered: number;
  /** Items whose trade status or recipe isn't known yet: look them up and run it again. */
  unknown: number[];
}

/**
 * Turns a shopping list into what to buy on the Trading Post. Items it doesn't sell are crafted
 * instead, so their ingredients take their place, down to things it does sell (or nothing does).
 * Storage is used first at every level.
 */
export function tradingPostList(
  lines: ShoppingLine[], holdings: { owned?: Record<number, number> | null; wallet?: Record<number, number> | null } | null | undefined,
  traded: (id: number) => boolean | undefined, recipe: (id: number) => RecipeLike | null | undefined,
): TradingPostList {
  const owned = holdings?.owned;
  const wallet = holdings?.wallet;
  const items = new Map<number, ShoppingLine>();
  const currencies: ShoppingLine[] = [];
  const crafted = new Map<number, number>(); // crafts already broken down, per item
  const unknown = new Set<number>();
  const queue: number[] = [];
  const add = (id: number, amount: number, forWhat: string[]) => {
    const line = items.get(id) || { kind: 'item' as const, id, need: 0, have: owned ? owned[id] || 0 : null, for: [] };
    line.need += amount;
    forWhat.forEach(f => { if (!line.for.includes(f)) line.for.push(f); });
    items.set(id, line);
    queue.push(id);
  };
  lines.forEach(l => (l.kind === 'currency' ? currencies.push(l) : add(l.id, l.need, l.for)));
  // Each pass breaks down only the crafts not yet counted, so the order items arrive in doesn't matter
  for (let guard = 0; queue.length && guard < 5000; guard++) {
    const id = queue.shift()!;
    const line = items.get(id)!;
    const t = traded(id);
    if (t === undefined) { unknown.add(id); continue; }
    if (t) continue;
    const r = recipe(id);
    if (r === undefined) { unknown.add(id); continue; }
    if (!r) continue;
    const crafts = Math.ceil(Math.max(line.need - (line.have || 0), 0) / r.makes);
    const more = crafts - (crafted.get(id) || 0);
    if (more <= 0) continue;
    crafted.set(id, crafts);
    r.ingredients.forEach(x => {
      if (x.currency) {
        const c = currencies.find(l => l.id === x.id) || (currencies.push({ kind: 'currency', id: x.id, need: 0, have: wallet ? wallet[x.id] || 0 : null, for: [] }), currencies[currencies.length - 1]);
        c.need += x.count * more;
        line.for.forEach(f => { if (!c.for.includes(f)) c.for.push(f); });
      } else add(x.id, x.count * more, line.for);
    });
  }
  const missing = (l: ShoppingLine) => l.need - (l.have || 0) > 0;
  const all = [...items.values()];
  return {
    buy: all.filter(l => traded(l.id) && missing(l)),
    // Kept when already collected, so the list can be ticked off; crafted ones are broken down instead
    other: [...currencies, ...all.filter(l => traded(l.id) === false && !recipe(l.id))],
    covered: all.filter(l => !missing(l) && traded(l.id)).length,
    unknown: [...unknown],
  };
}
