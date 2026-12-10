// Builds src/content/gearIndex.json: which level 80 exotic, ascended and legendary gear exists for
// each slot and stat combination, plus the superior runes and sigils. The gear planner uses it to turn
// "Berserker's ascended helm, heavy" into an item to craft, buy or work toward.
// Run with `npm run gear` after a game update; the API is public, so no key is needed.
//
// Output:
//   stats:   { statsId: name }                        every stat combination gear can carry
//   pick:    { slot: { rarity: { statName: itemId } } } one item per slot, rarity and stats, preferring
//            ones that can be crafted (ascended) or bought (exotic)
//   choices: { slot: { statName: itemId[] } }      every ascended item for a slot and stats, best first,
//            where there's more than one to choose from
//   legendary: { slot: itemId[] }
//   runes, sigils: [itemId, name][]
// where slot is "Helm:Heavy" for armor, the weapon type ("Greatsword") for weapons, "Ring", "Accessory",
// "Amulet" or "Back".

import { writeFile } from 'node:fs/promises';

const API = 'https://api.guildwars2.com/v2';
const pause = ms => new Promise(r => setTimeout(r, ms));
const get = async path => {
  for (let tries = 0; ; tries++) {
    await pause(120); // stay well under the API's rate limit
    const res = await fetch(API + path);
    if (res.ok || res.status === 206) return res.json();
    if (res.status === 404) return [];
    if (tries >= 3) throw new Error(`${path} returned ${res.status}`);
    await pause(2000 * (tries + 1));
  }
};
const many = async (path, ids) => {
  const out = [];
  for (let i = 0; i < ids.length; i += 200) {
    out.push(...await get(`${path}?ids=${ids.slice(i, i + 200).join(',')}`));
    process.stdout.write(`\r${path} ${Math.min(i + 200, ids.length)} / ${ids.length}`);
  }
  process.stdout.write('\n');
  return out;
};

const RARITIES = new Set(['Exotic', 'Ascended', 'Legendary']);
const GEAR = new Set(['Armor', 'Weapon', 'Trinket', 'Back']);
const SKIP_WEAPONS = new Set(['SmallBundle', 'LargeBundle', 'Toy', 'ToyTwoHanded']);

const slotOf = i => {
  const d = i.details || {};
  if (i.type === 'Armor') return d.weight_class && d.weight_class !== 'Clothing' ? `${d.type}:${d.weight_class}` : null;
  if (i.type === 'Weapon') return SKIP_WEAPONS.has(d.type) ? null : d.type;
  if (i.type === 'Trinket') return d.type;
  if (i.type === 'Back') return 'Back';
  return null;
};
// Gear only PvP can use carries a PvP game type and nothing else
const pve = i => !i.game_types || i.game_types.includes('Pve');
const tradeable = i => !(i.flags || []).some(f => f === 'AccountBound' || f === 'SoulbindOnAcquire' || f === 'NoSell');

const allIds = await get('/items');
console.log(`${allIds.length} items`);
const items = (await many('/items', allIds)).filter(i => {
  if (i.type === 'UpgradeComponent') return i.rarity === 'Exotic' && /^Superior (Rune|Sigil) of /.test(i.name);
  return GEAR.has(i.type) && RARITIES.has(i.rarity) && i.level === 80 && pve(i) && slotOf(i);
});
console.log(`${items.length} gear items and upgrades`);

// Which items have a crafting recipe
const recipeIds = await get('/recipes');
const craftable = new Set((await many('/recipes', recipeIds)).map(r => r.output_item_id));

const statIds = new Set();
items.forEach(i => {
  const d = i.details || {};
  if (d.infix_upgrade?.id) statIds.add(d.infix_upgrade.id);
  (d.stat_choices || []).forEach(id => statIds.add(id));
});
const statList = await many('/itemstats', [...statIds]);
const stats = Object.fromEntries(statList.filter(s => s.name).map(s => [s.id, s.name]));

// One item per slot, rarity and stats: the best by how easily a player gets it
const score = i => {
  const fixed = !!i.details?.infix_upgrade?.id;
  if (i.rarity === 'Exotic') return (tradeable(i) ? 4 : 0) + (fixed ? 2 : 0) + (craftable.has(i.id) ? 1 : 0);
  return (craftable.has(i.id) ? 4 : 0) + (fixed ? 2 : 0);
};
const pick = {}, best = {}, legendary = {}, all = {};
items.filter(i => i.type !== 'UpgradeComponent').forEach(i => {
  const slot = slotOf(i);
  if (i.rarity === 'Legendary') { (legendary[slot] ||= []).push(i.id); return; }
  const d = i.details || {};
  const names = [...new Set((d.infix_upgrade?.id ? [d.infix_upgrade.id] : d.stat_choices || []).map(id => stats[id]).filter(Boolean))];
  names.forEach(name => {
    const key = `${slot}|${i.rarity}|${name}`;
    if (i.rarity === 'Ascended') (all[key] ||= []).push(i);
    if (best[key] && score(best[key]) >= score(i)) return;
    best[key] = i;
    ((pick[slot] ||= {})[i.rarity] ||= {})[name] = i.id;
  });
});

const upgrades = kind => items.filter(i => i.type === 'UpgradeComponent' && i.name.startsWith(`Superior ${kind} of `) && tradeable(i))
  .map(i => [i.id, i.name]).sort((a, b) => a[1].localeCompare(b[1]));

// Every ascended item for a slot and stats, for players who want a particular one
const choices = {};
Object.entries(all).forEach(([key, list]) => {
  if (list.length < 2) return;
  const [slot, , name] = key.split('|');
  (choices[slot] ||= {})[name] = list.sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name)).map(i => i.id);
});

const out = { stats, pick, choices, legendary, runes: upgrades('Rune'), sigils: upgrades('Sigil') };
await writeFile(new URL('../src/content/gearIndex.json', import.meta.url), JSON.stringify(out));
console.log(`Wrote ${Object.keys(pick).length} slots, ${out.runes.length} runes, ${out.sigils.length} sigils`);
