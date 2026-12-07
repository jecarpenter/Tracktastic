import { chunked, getJSON } from './api';
import { bitState, stepState, unlockState } from './progress';
import { WARDROBE, loadCatalog } from './wardrobe';

// The inventory page: every stack on the account, what the item is and whether anything still
// needs it. What "needs" means, strongest first:
//   1. a tracked goal (materials, steps, unlocks or a collection step that isn't done)
//   2. any other collection achievement the account hasn't finished (src/itemUses.json)
//   3. an unlock the account doesn't have yet (skin, dye, mini, recipe, glider, outfit…)
// Everything else gets advice from the item's own type: deposit, open, use, sell, salvage.
// The API can't see Mystic Forge recipes or event/vendor uses, so "nothing needs it" is only ever
// a hint, and each item offers a recipe lookup and a wiki link before throwing anything away.

export const VERDICTS = {
  goal: { label: 'Keep for a goal', color: 'success', order: 0 },
  collection: { label: 'Keep for a collection', color: 'success', order: 1 },
  unlock: { label: 'Use to unlock', color: 'info', order: 2 },
  open: { label: 'Open it', color: 'info', order: 3 },
  use: { label: 'Use it', color: 'info', order: 4 },
  deposit: { label: 'Deposit', color: 'primary', order: 5 },
  gear: { label: 'Gear', color: 'default', order: 6 },
  stored: { label: 'In storage', color: 'default', order: 7 },
  sell: { label: 'Sell', color: 'warning', order: 8 },
  salvage: { label: 'Salvage', color: 'warning', order: 9 },
  vendor: { label: 'Sell to a merchant', color: 'warning', order: 10 },
  discard: { label: 'Safe to destroy', color: 'warning', order: 11 },
  check: { label: 'Check first', color: 'default', order: 12 },
};

export const RARITY = {
  Junk: '#9d9d9d', Basic: '#8a8a8a', Fine: '#62a4da', Masterwork: '#1a9306', Rare: '#e4b800',
  Exotic: '#ffa405', Ascended: '#fb3e8d', Legendary: '#7f3fbf',
};

export function coins(c) {
  if (!c) return '0c';
  const g = Math.floor(c / 10000), s = Math.floor((c % 10000) / 100), cu = c % 100;
  return [g && `${g}g`, s && `${s}s`, cu && `${cu}c`].filter(Boolean).join(' ');
}

const bound = it => (it.flags || []).some(f => f === 'AccountBound' || f === 'SoulbindOnAcquire');
const EQUIPMENT = new Set(['Armor', 'Weapon', 'Back', 'Trinket']);

/**
 * Everything the page needs beyond the synced account, loaded once per visit:
 * item details, Trading Post prices, all achievement progress, unlocked skins and the
 * collection index. Only the account's own endpoints get the key.
 */
export async function loadInventoryInfo(key, itemIds) {
  const [itemList, usesMod, progressList, skins, catalogs, storable] = await Promise.all([
    chunked('/items', itemIds),
    import('./itemUses.json'),
    getJSON('/account/achievements', key).catch(() => null),
    getJSON('/account/skins', key).then(l => new Set(l)).catch(() => null),
    Promise.all(WARDROBE.map(([type]) => loadCatalog(type).then(list => [type, list]).catch(() => [type, []]))),
    // Which items material storage takes (crafting parts like insignias don't go in)
    getJSON('/materials?ids=all').then(cats => new Set(cats.flatMap(c => c.items))).catch(() => null),
  ]);
  const items = Object.fromEntries(itemList.map(i => [i.id, i]));
  const uses = usesMod.default || usesMod;

  const tradeable = itemList.filter(i => !bound(i) && !(i.flags || []).includes('NoSell')).map(i => i.id);
  const priceList = await chunked('/commerce/prices', tradeable).catch(() => []);
  const prices = Object.fromEntries(priceList.map(p => [p.id, { buy: p.buys?.unit_price || 0, sell: p.sells?.unit_price || 0 }]));

  // Collections that ask for these items (or their skins), with names and which step is which
  const achIds = new Set();
  itemList.forEach(i => {
    (uses.items[i.id] || []).forEach(a => achIds.add(a));
    (uses.skins[i.default_skin] || []).forEach(a => achIds.add(a));
  });
  const achList = await chunked('/achievements', [...achIds]).catch(() => []);
  const achievements = Object.fromEntries(achList.map(a => [a.id, a]));

  // Item id → the wardrobe entries it unlocks
  const unlocks = {};
  catalogs.forEach(([type, list]) => list.forEach(e => (e.items || []).forEach(id => {
    (unlocks[id] ||= []).push({ type, id: e.id, name: e.name });
  })));

  return {
    items, prices, uses, achievements, unlocks, skins, storable,
    progress: progressList && Object.fromEntries(progressList.map(p => [p.id, p])),
  };
}

/** Item id → [{ goal, text, need }] for whatever the tracked goals still need. */
export function goalNeeds(goals, ctx, bitNames) {
  const out = {};
  const add = (id, goal, text, need = 1) => id && (out[id] ||= []).push({ goal: goal.name, text, need });
  goals.forEach(g => {
    (g.materials || []).forEach(([name, kind, id, need]) => kind === 'item' && add(id, g, `${need} for crafting`, need));
    (g.steps || []).forEach(step => {
      if (step[3] && !stepState(ctx, g, step)) add(step[3], g, `step "${step[1]}"`);
    });
    (g.unlocks || []).forEach(u => {
      if ((u.kind || 'item') !== 'item') return;
      const st = unlockState(ctx, g, u);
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
function openCollections(item, info) {
  const found = [];
  const check = (achIds, type, id) => (achIds || []).forEach(achId => {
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

/** What the item unlocks, and whether the account already has it. */
function unlockInfo(item, info, account) {
  const d = item.details || {};
  const wardrobe = account?.wardrobe || {};
  const results = (info.unlocks[item.id] || []).map(u => ({ what: u.name, have: wardrobe[u.type] ? wardrobe[u.type].has(u.id) : null }));
  if (d.unlock_type === 'Dye' && d.color_id && !results.length) results.push({ what: 'a dye', have: wardrobe.dyes ? wardrobe.dyes.has(d.color_id) : null });
  if (d.unlock_type === 'CraftingRecipe' && d.recipe_id) results.push({ what: 'a crafting recipe', have: account?.recipes ? account.recipes.has(d.recipe_id) : null });
  if (item.type === 'MiniPet' && d.minipet_id && !results.length) results.push({ what: 'a miniature', have: wardrobe.minis ? wardrobe.minis.has(d.minipet_id) : null });
  (d.skins || []).forEach(s => results.push({ what: 'a skin', have: info.skins ? info.skins.has(s) : null }));
  if (EQUIPMENT.has(item.type) && item.default_skin && info.skins) {
    results.push({ what: 'its skin', have: info.skins.has(item.default_skin), skin: true });
  }
  return results;
}

const CONSUMABLE = {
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

/**
 * One row per item across the account: { item, count, where[], verdict, reasons[], value }.
 * `value` is what selling everything would bring, for the sort.
 */
export function analyzeInventory(account, info, needs) {
  const rows = new Map();
  (account?.stacks || []).forEach(s => {
    const item = info.items[s.id];
    if (!item) return;
    const row = rows.get(s.id) || { id: s.id, item, count: 0, where: {}, bound: new Set() };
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
    const total = account.owned?.[item.id] || row.count;
    const inBags = Object.keys(row.where).some(w => w !== 'Material storage');
    // The reason that decided the verdict leads; later findings become notes under it
    let verdict = null;
    const reasons = [];
    const decide = (v, why) => { if (verdict) reasons.push(why); else { verdict = v; reasons.unshift(why); } };
    const note = why => reasons.push(why);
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
    const spentUnlock = allUnlocked && item.type === 'Consumable' && ['Unlock', 'Transmutation'].includes(d.type);

    // 4. Advice from the item's type
    if (item.rarity === 'Junk') {
      decide('vendor', `Junk: sell it to any merchant for ${coins(item.vendor_value * row.count)}.`);
    } else if (item.type === 'Container') {
      decide('open', 'A container: open it to see what\'s inside.');
    } else if (row.where['Material storage'] || (item.type === 'CraftingMaterial' && (!info.storable || info.storable.has(item.id)))) {
      const extra = row.count - (row.where['Material storage'] || 0);
      if (inBags && cap && row.where['Material storage'] >= cap) {
        const why = `Material storage is full for this (${cap}), so the ${extra} in your bags and bank can't go in.`;
        if (verdict) note(why);
        else if (price && (price.buy || price.sell)) { sellCount = extra; decide('sell', `${why} Sell the spares: about ${coins(price.buy || price.sell)} each.`); }
        else decide('check', `${why} It can't be sold, so spend the spares in crafting or the Mystic Forge, or keep them banked.`);
      } else if (inBags) decide('deposit', 'A crafting material: deposit it into material storage to free the slot (Deposit All Materials in the inventory menu). If storage is full, the spares can be sold.');
      else decide('stored', 'Kept in material storage, where it takes no bag space.');
    } else if (item.type === 'Consumable' && !spentUnlock) {
      decide('use', CONSUMABLE[d.type] || 'A consumable: use it.');
    } else if (item.type === 'Gizmo' || item.type === 'Tool' || item.type === 'Gathering') {
      decide('use', item.type === 'Gathering' ? 'A gathering tool: equip it on a character.' : 'Use it from your inventory to see what it does. Many gizmos are story items, portals or toys.');
    } else if (EQUIPMENT.has(item.type) && (item.rarity === 'Ascended' || item.rarity === 'Legendary')) {
      decide('gear', `${item.rarity} gear: keep it if a build uses it. Unused ascended pieces can be salvaged for Ectoplasm or stat-swapped in the Mystic Forge.`);
    } else if (EQUIPMENT.has(item.type) && bound(item) && !verdict) {
      decide('salvage', 'Nothing needs this account-bound gear: salvage it for materials and its rune or sigil.');
    }
    if (alreadyLine) note(alreadyLine);
    if (item.type === 'CraftingMaterial' && info.storable && !info.storable.has(item.id) && !row.where['Material storage']) {
      note('A crafting part that material storage doesn\'t take: craft it into something or sell it.');
    }
    if (item.type === 'UpgradeComponent') note('A rune, sigil or infusion: worth keeping only if one of your builds uses it.');
    if (item.type === 'Trophy' && item.rarity === 'Legendary') note('A legendary gift: part of a legendary recipe in the Mystic Forge.');
    else if (item.type === 'Trophy') note('Trophies often feed Mystic Forge recipes, keys or collections the API can\'t see, so check the wiki if it looks special.');

    // 5. Nothing needs it: sell, vendor or let it go
    const each = price && (price.buy || price.sell);
    if (!verdict) {
      if (each) {
        decide('sell', `Nothing you track or collect needs it. Trading Post: about ${coins(each)} each, ${coins(Math.round(each * 0.85) * row.count)} for all after fees${price.buy ? ' if you sell instantly' : ''}.`);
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

    return { ...row, verdict, reasons, value: (each || item.vendor_value || 0) * sellCount, description: clean(item.description) };
  });
}

const clean = s => (s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

/** Recipes the item goes into, as output item names (on demand; one item at a time). */
export async function recipesUsing(itemId) {
  const ids = await getJSON(`/recipes/search?input=${itemId}`);
  if (!ids.length) return { total: 0, names: [] };
  const recipes = await chunked('/recipes', ids.slice(0, 50));
  const outputs = await chunked('/items', recipes.map(r => r.output_item_id));
  const names = Object.fromEntries(outputs.map(i => [i.id, i.name]));
  return { total: ids.length, names: [...new Set(recipes.map(r => names[r.output_item_id]).filter(Boolean))] };
}
