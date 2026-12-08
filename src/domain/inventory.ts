import type { AccountSnapshot, AchievementDef, AchievementProgress, Goal, Item, ProgressContext, WardrobeType } from './model';
import { bitState, itemState, stepState } from './progress';

// The inventory advice: every stack on the account, what the item is and whether anything still
// needs it. What "needs" means, strongest first:
//   1. a tracked goal (materials, steps, unlocks or a collection step that isn't done)
//   2. any other collection achievement the account hasn't finished
//   3. an unlock the account doesn't have yet (skin, dye, mini, recipe, glider, outfit…)
// Everything else gets advice from the item's own type: deposit, open, use, sell, salvage.
// The API can't see Mystic Forge recipes or event/vendor uses, so "nothing needs it" is only ever
// a hint, and each item offers a recipe lookup and a wiki link before throwing anything away.

export const VERDICT_ORDER = [
  'goal', 'collection', 'unlock', 'open', 'use', 'deposit', 'gear', 'stored', 'sell', 'salvage', 'vendor', 'discard', 'check',
] as const;
export type Verdict = typeof VERDICT_ORDER[number];
/** Verdicts that mean the item can leave the account. */
export const LET_GO: ReadonlySet<Verdict> = new Set<Verdict>(['sell', 'salvage', 'vendor', 'discard']);

export function coins(c: number): string {
  if (!c) return '0c';
  const g = Math.floor(c / 10000), s = Math.floor((c % 10000) / 100), cu = c % 100;
  return [g && `${g.toLocaleString('en-US')}g`, s && `${s}s`, cu && `${cu}c`].filter(Boolean).join(' ');
}

const bound = (it: Item) => (it.flags || []).some(f => f === 'AccountBound' || f === 'SoulbindOnAcquire');
const EQUIPMENT = new Set(['Armor', 'Weapon', 'Back', 'Trinket']);
const clean = (s?: string) => (s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

/** Which achievements ask for an item, or for a skin, as a collection step. */
export interface ItemUses { items: Record<string, number[]>; skins: Record<string, number[]> }

/** What the advice needs beyond the synced account. */
export interface InventoryInfo {
  items: Record<number, Item>;
  prices: Record<number, { buy: number; sell: number }>;
  uses: ItemUses;
  /** Definitions of the collections in `uses` that these items appear in. */
  achievements: Record<number, AchievementDef>;
  /** Item id → wardrobe entries it unlocks. */
  unlocks: Record<number, { type: WardrobeType; id: number; name: string }[]>;
  skins: Set<number> | null;
  /** Items material storage takes. */
  storable: Set<number> | null;
  /** All achievement progress on the account. */
  progress: Record<number, AchievementProgress> | null;
}

export interface GoalNeed { goal: string; text: string; need: number }

/** Item id → what the tracked goals still need it for. */
export function goalNeeds(goals: Goal[], ctx: ProgressContext): Record<number, GoalNeed[]> {
  const out: Record<number, GoalNeed[]> = {};
  const add = (id: number | undefined, goal: Goal, text: string, need = 1) => {
    if (id) (out[id] ||= []).push({ goal: goal.name, text, need });
  };
  goals.forEach(g => {
    (g.materials || []).forEach(([, kind, id, need]) => kind === 'item' && add(id, g, `${need} for crafting`, need));
    (g.steps || []).forEach(step => {
      if (step[3] && !stepState(ctx, g, step)) add(step[3], g, `step "${step[1]}"`);
    });
    (g.unlocks || []).forEach(u => {
      if (u.kind !== 'item') return;
      const st = itemState(ctx, g, u);
      if (!st.done) add(u.id, g, `${st.need} to stock up`, st.need);
    });
    g.sections.flatMap(s => s.achievements).forEach(achId => {
      const def = ctx.defs[achId];
      (def?.bits || []).forEach((b, i) => {
        if (b.type !== 'Item' || bitState(ctx, achId, i)) return;
        if (g.only?.[achId] && !g.only[achId].includes(i)) return;
        add(b.id, g, `collection step in ${def.name}`);
      });
    });
    [g.itemId, ...(g.itemIds || [])].forEach(id => add(id, g, 'the goal itself'));
  });
  return out;
}

/** Unfinished collections that ask for this item (by item or by its skin). */
function openCollections(item: Item, info: InventoryInfo) {
  const found: { id: number; name: string }[] = [];
  const check = (achIds: number[] | undefined, type: 'Item' | 'Skin', id: number) => (achIds || []).forEach(achId => {
    const def = info.achievements[achId];
    if (!def) return;
    const prog = info.progress?.[achId];
    if (prog?.done && !def.flags?.includes('Repeatable')) return;
    const idx = (def.bits || []).findIndex(b => b.type === type && b.id === id);
    if (idx >= 0 && prog?.bits?.includes(idx)) return;
    if (!found.some(f => f.id === achId)) found.push({ id: achId, name: def.name });
  });
  check(info.uses.items[item.id], 'Item', item.id);
  if (item.default_skin) check(info.uses.skins[item.default_skin], 'Skin', item.default_skin);
  return found;
}

interface UnlockFact { what: string; have: boolean | null; skin?: boolean }

/** What the item unlocks, and whether the account already has it. */
function unlockInfo(item: Item, info: InventoryInfo, account: AccountSnapshot | null): UnlockFact[] {
  const d = item.details || {};
  const wardrobe = account?.wardrobe || {};
  const has = (type: WardrobeType, id: number) => { const set = wardrobe[type]; return set ? set.has(id) : null; };
  const results: UnlockFact[] = (info.unlocks[item.id] || []).map(u => ({ what: u.name, have: has(u.type, u.id) }));
  if (d.unlock_type === 'Dye' && d.color_id && !results.length) results.push({ what: 'a dye', have: has('dyes', d.color_id) });
  if (d.unlock_type === 'CraftingRecipe' && d.recipe_id) results.push({ what: 'a crafting recipe', have: account?.recipes ? account.recipes.has(d.recipe_id) : null });
  if (item.type === 'MiniPet' && d.minipet_id && !results.length) results.push({ what: 'a miniature', have: has('minis', d.minipet_id) });
  (d.skins || []).forEach(s => results.push({ what: 'a skin', have: info.skins ? info.skins.has(s) : null }));
  if (EQUIPMENT.has(item.type) && item.default_skin && info.skins) {
    results.push({ what: 'its skin', have: info.skins.has(item.default_skin), skin: true });
  }
  return results;
}

const CONSUMABLE: Record<string, string> = {
  Food: 'Food: eat it for a 30 to 60 minute buff, or keep it for raids and fractals.',
  Utility: 'Utility: a buff for 30 to 60 minutes, or keep it for raids and fractals.',
  Booster: 'A booster: use it when you play a long session.',
  Transmutation: 'Transmutation charge: changes the look of gear in the wardrobe.',
  Generic: 'Use it from your inventory to see what it does.',
  Immediate: 'Use it from your inventory.',
  AppearanceChange: 'Changes your character\'s look or name.',
  ContractNpc: 'Summons an NPC for a while (bank, merchant or similar).',
  TeleportToFriend: 'Teleports you to a friend on any map.',
  UpgradeRemoval: 'Removes an upgrade from gear without destroying it.',
  RandomUnlock: 'Unlocks a random skin, dye or similar.',
  Currency: 'Turns into a wallet currency when used.',
};

export interface InventoryRow {
  id: number;
  item: Item;
  count: number;
  /** Place → count held there. */
  where: Record<string, number>;
  bound: Set<string>;
  verdict: Verdict;
  /** The deciding reason first, then notes. */
  reasons: string[];
  /** What selling the spares would bring, for sorting. */
  value: number;
  description: string;
}

/** One row per item across the account, each with advice. */
export function analyzeInventory(account: AccountSnapshot | null, info: InventoryInfo, needs: Record<number, GoalNeed[]>): InventoryRow[] {
  const rows = new Map<number, Pick<InventoryRow, 'id' | 'item' | 'count' | 'where' | 'bound'>>();
  (account?.stacks || []).forEach(s => {
    const item = info.items[s.id];
    if (!item) return;
    const row = rows.get(s.id) || { id: s.id, item, count: 0, where: {}, bound: new Set<string>() };
    row.count += s.count;
    row.where[s.where] = (row.where[s.where] || 0) + s.count;
    if (s.binding) row.bound.add(s.binding);
    rows.set(s.id, row);
  });

  // Material storage size isn't in the API; when several materials sit at the same top count,
  // that count is the cap (250 per upgrade level), and anything at it is full
  const stored = (account?.stacks || []).filter(s => s.where === 'Material storage').map(s => s.count);
  const top = Math.max(0, ...stored);
  const cap = top >= 250 && stored.filter(n => n === top).length >= 3 ? top : null;

  return [...rows.values()].map(row => {
    const { item } = row;
    const d = item.details || {};
    const price = info.prices[item.id];
    const flags = new Set(item.flags || []);
    const total = account?.owned?.[item.id] || row.count;
    const inStorage = row.where['Material storage'] || 0;
    const inBags = Object.keys(row.where).some(w => w !== 'Material storage');
    // The reason that decided the verdict leads; later findings become notes under it
    let verdict = null as Verdict | null;
    const reasons: string[] = [];
    const decide = (v: Verdict, why: string) => { if (verdict) reasons.push(why); else { verdict = v; reasons.unshift(why); } };
    const note = (why: string) => reasons.push(why);
    let sellCount = row.count; // only spares count toward what selling would bring

    // 1. Tracked goals
    const goalUses = needs[item.id] || [];
    if (goalUses.length) {
      goalUses.forEach(u => decide('goal', `${u.goal} needs it: ${u.text}.`));
      const need = goalUses.reduce((n, u) => n + (u.need || 1), 0);
      if (total > need && item.type === 'CraftingMaterial') note(`You hold ${total}, ${total - need} more than your goals need.`);
    }

    // 2. Unfinished collections
    const cols = openCollections(item, info);
    if (cols.length) {
      const names = [...new Set(cols.map(c => c.name))];
      decide('collection', `An unfinished collection asks for it: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}.`);
    }

    // 3. Unlocks
    const unl = unlockInfo(item, info, account);
    const missing = unl.filter(u => u.have === false);
    const allUnlocked = unl.length > 0 && unl.every(u => u.have);
    if (missing.length) {
      decide('unlock', missing[0].skin
        ? 'Its skin isn\'t in your wardrobe yet. Equip it once (or bind it) to unlock the skin, then you can let it go.'
        : `Unlocks ${[...new Set(missing.map(u => u.what))].join(', ')}, which your account doesn't have yet. Use it.`);
    }
    const alreadyLine = allUnlocked && (unl[0].skin ? 'You already have its skin.' : `You already have ${[...new Set(unl.map(u => u.what))].join(', ')} unlocked.`);
    // Unlock items whose unlock you already have are only worth what they sell for
    const spentUnlock = allUnlocked && item.type === 'Consumable' && ['Unlock', 'Transmutation'].includes(d.type || '');

    // 4. Advice from the item's type
    if (item.rarity === 'Junk') {
      decide('vendor', `Junk: sell it to any merchant for ${coins((item.vendor_value || 0) * row.count)}.`);
    } else if (item.type === 'Container') {
      decide('open', 'A container: open it to see what\'s inside.');
    } else if (inStorage || (item.type === 'CraftingMaterial' && (!info.storable || info.storable.has(item.id)))) {
      const extra = row.count - inStorage;
      if (inBags && cap && inStorage >= cap) {
        const why = `Material storage is full for this (${cap}), so the ${extra} in your bags and bank can't go in.`;
        if (verdict) note(why);
        else if (price && (price.buy || price.sell)) { sellCount = extra; decide('sell', `${why} Sell the spares: about ${coins(price.buy || price.sell)} each.`); }
        else decide('check', `${why} It can't be sold, so spend the spares in crafting or the Mystic Forge, or keep them banked.`);
      } else if (inBags) decide('deposit', 'A crafting material: deposit it into material storage to free the slot (Deposit All Materials in the inventory menu). If storage is full, the spares can be sold.');
      else decide('stored', 'Kept in material storage, where it takes no bag space.');
    } else if (item.type === 'Consumable' && !spentUnlock) {
      decide('use', CONSUMABLE[d.type || ''] || 'A consumable: use it.');
    } else if (item.type === 'Gizmo' || item.type === 'Tool' || item.type === 'Gathering') {
      decide('use', item.type === 'Gathering' ? 'A gathering tool: equip it on a character.' : 'Use it from your inventory to see what it does. Many gizmos are story items, portals or toys.');
    } else if (EQUIPMENT.has(item.type) && (item.rarity === 'Ascended' || item.rarity === 'Legendary')) {
      decide('gear', `${item.rarity} gear: keep it if a build uses it. Unused ascended pieces can be salvaged for Ectoplasm or stat-swapped in the Mystic Forge.`);
    } else if (EQUIPMENT.has(item.type) && bound(item) && !verdict) {
      decide('salvage', 'Nothing needs this account-bound gear: salvage it for materials and its rune or sigil.');
    }
    if (alreadyLine) note(alreadyLine);
    if (item.type === 'CraftingMaterial' && info.storable && !info.storable.has(item.id) && !inStorage) {
      note('A crafting part that material storage doesn\'t take: craft it into something or sell it.');
    }
    if (item.type === 'UpgradeComponent') note('A rune, sigil or infusion: worth keeping only if one of your builds uses it.');
    if (item.type === 'Trophy' && item.rarity === 'Legendary') note('A legendary gift: part of a legendary recipe in the Mystic Forge.');
    else if (item.type === 'Trophy') note('Trophies often feed Mystic Forge recipes, keys or collections the API can\'t see, so check the wiki if it looks special.');

    // 5. Nothing needs it: sell, vendor or let it go
    const each = price ? price.buy || price.sell : 0;
    if (!verdict) {
      if (each) {
        decide('sell', `Nothing you track or collect needs it. Trading Post: about ${coins(each)} each, ${coins(Math.round(each * 0.85) * row.count)} for all after fees${price!.buy ? ' if you sell instantly' : ''}.`);
      } else if (item.vendor_value && !flags.has('NoSell')) {
        decide('vendor', `Nothing you track or collect needs it. A merchant pays ${coins(item.vendor_value * row.count)} for all ${row.count}.`);
      } else if (spentUnlock) {
        decide('discard', 'You already have what it unlocks and it can\'t be sold, so it\'s safe to destroy.');
      } else {
        decide('check', 'Nothing you track or collect needs it, but it can\'t be sold either. Check its recipes or the wiki before destroying it.');
      }
    } else if (verdict === 'salvage' && each) {
      note(`Or sell it for about ${coins(each)}.`);
    }

    return {
      ...row,
      verdict: verdict as Verdict,
      reasons,
      value: (each || item.vendor_value || 0) * sellCount,
      description: clean(item.description),
    };
  });
}
