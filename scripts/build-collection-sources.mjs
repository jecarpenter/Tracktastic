// Builds src/content/collectionSources.json: where each armor/weapon/back skin and miniature can come
// from, so Collections can filter by source. Run with `npm run sources` after a game update.
//
// Output: { skins: {skinId: flags}, minis: {miniId: flags} }, flags being letters:
//   v  sold by a vendor outside festivals    f  tied to a festival (its vendors or achievements)
//   c  made at a crafting station or the Mystic Forge
//   a  rewarded by an achievement
// Sources: vendor offers and Mystic Forge recipes from the wiki's structured data; crafting recipes
// and achievement rewards from the GW2 API.

import { writeFile } from 'node:fs/promises';

const API = 'https://api.guildwars2.com/v2';
const WIKI = 'https://wiki.guildwars2.com/api.php?format=json&formatversion=2&origin=*';
const UA = { 'User-Agent': 'Tracktastic collection sources builder' };
const pause = ms => new Promise(r => setTimeout(r, ms));

const get = async path => {
  for (let tries = 0; ; tries++) {
    await pause(120);
    const res = await fetch(API + path);
    if (res.ok || res.status === 206) return res.json();
    if (res.status === 404) return [];
    if (tries >= 4) throw new Error(`${path} returned ${res.status}`);
    await pause(2000 * (tries + 1));
  }
};
const getMany = async (path, ids) => {
  const out = [];
  for (let i = 0; i < ids.length; i += 200) {
    out.push(...await get(`${path}?ids=${ids.slice(i, i + 200).join(',')}`));
    process.stdout.write(`\r${path}: ${Math.min(i + 200, ids.length)} / ${ids.length}   `);
  }
  console.log();
  return out;
};
const ask = async (query, label) => {
  const out = [];
  for (let offset = 0; offset !== undefined;) {
    await pause(300);
    const res = await fetch(`${WIKI}&action=ask&query=${encodeURIComponent(`${query}|limit=500|offset=${offset}`)}`, { headers: UA });
    const d = await res.json();
    if (d.error) throw new Error(JSON.stringify(d.error).slice(0, 300));
    out.push(...Object.entries(d.query?.results || {}));
    offset = d['query-continue-offset'];
    process.stdout.write(`\r${label}: ${out.length}   `);
  }
  console.log();
  return out;
};
const first = v => (Array.isArray(v) ? v[0] : v);

// Big result sets: count them, then fetch the 500-row pages a few at a time (each takes a minute or more)
const askAll = async (query, cond, label) => {
  const res = await fetch(`${WIKI}&action=parse&contentmodel=wikitext&prop=text&text=${encodeURIComponent(`{{#ask:${cond}|format=count}}`)}`, { headers: UA });
  const total = Number((await res.json()).parse.text.replace(/<[^>]+>/g, '').trim());
  const offsets = Array.from({ length: Math.ceil(total / 500) }, (_, i) => i * 500);
  const out = [];
  let next = 0;
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (next < offsets.length) {
      const offset = offsets[next++];
      for (let tries = 0; ; tries++) {
        try {
          const r = await fetch(`${WIKI}&action=ask&query=${encodeURIComponent(`${query}|limit=500|offset=${offset}`)}`, { headers: UA });
          const d = await r.json();
          if (d.error) throw new Error(JSON.stringify(d.error).slice(0, 300));
          out.push(...Object.entries(d.query?.results || {}));
          break;
        } catch (err) {
          if (tries >= 3) throw err;
          await pause(5000);
        }
      }
      process.stdout.write(`${label}: ${out.length} / ${total}   `);
    }
  }));
  console.log();
  return out;
};

// Festival vendors and the currencies they take
const FESTIVAL = /candy corn|nougat|plastic fangs|chattering skull|gibbering skull|trick-or-treat|mad king|snowflake|snow diamond|wintersday|lucky envelope|lunar new year|zhaitaffy|jorbreaker|dragon bash|bauble|continue coin|super adventure|festival token|four winds|zephyr|halloween|toypocalypse/i;

const flags = new Map(); // item id → Set of letters
const mark = (id, letter) => { if (!flags.has(id)) flags.set(id, new Set()); flags.get(id).add(letter); };

// ----- vendors (wiki) -----
const offerQuery = cond => `${cond}|?Sells item.Has game id=id|?Has item cost|?Has vendor`;
// Only offers for minis and items with a skin: the wiki holds about 86,000 offers in all
const offers = [
  ...await ask(offerQuery('[[Sells item.Has item type::Miniature]]'), 'mini offers'),
  ...await askAll(offerQuery('[[Sells item.Has skin::+]]'), '[[Sells item.Has skin::+]]', 'skin item offers'),
];
for (const [name, o] of offers) {
  if (name.includes('/historical')) continue; // vendors that are gone from the game
  const id = first(o.printouts.id);
  if (!id) continue;
  const currencies = (o.printouts['Has item cost'] || []).map(c => first(c['Has item currency']?.item) || '');
  const vendor = first(o.printouts['Has vendor'])?.fulltext || name;
  mark(id, FESTIVAL.test(vendor) || currencies.some(c => FESTIVAL.test(c)) ? 'f' : 'v');
}

// ----- festival categories (wiki): festival chests and drops never show up as vendor offers -----
const FESTIVAL_CATEGORIES = [
  'Halloween', 'Halloween 2012 items', 'Halloween armor', 'Halloween armor skins', 'Halloween weapon skins', 'Halloween weapons', 'Halloween miniatures',
  'Wintersday', 'Wintersday weapon skins', 'Wintersday Weapon Chest weapons', 'Wintersday miniatures', 'Wintersday: The Wondrous Workshop of Toymaker Tixx',
  'Lunar New Year', 'Lunar New Year miniatures', 'Dragon Bash', 'Dragon Bash Weapon Chest weapons', 'Dragon Bash miniatures',
  'Super Adventure Festival', 'Super Adventure Box items', 'Super Adventure Box weapon sets', 'Super Adventure Box miniatures',
  'Festival of the Four Winds', 'Festival of the Four Winds miniatures',
];
const festivalSkins = new Set();
for (const cat of FESTIVAL_CATEGORIES) {
  for (const [, page] of await ask(`[[Category:${cat}]]|?Has game id|?Has context`, cat)) {
    const context = first(page.printouts['Has context']);
    (page.printouts['Has game id'] || []).forEach(id => (context === 'Skin' ? festivalSkins.add(id) : mark(id, 'f')));
  }
}

// ----- crafting (API) and the Mystic Forge (wiki) -----
const recipeIds = await get('/recipes');
(await getMany('/recipes', recipeIds)).forEach(r => mark(r.output_item_id, 'c'));
(await ask('[[Has recipe source::Mystic forge]]|?Has output game id', 'forge recipes'))
  .forEach(([, r]) => { const id = first(r.printouts['Has output game id']); if (id) mark(id, 'c'); });

// ----- achievement rewards (API); festival achievements count as festival too -----
const groups = await get('/achievements/groups?ids=all');
const festivalCategories = new Set(groups.filter(g => /festival/i.test(g.name)).flatMap(g => g.categories));
const categories = await get('/achievements/categories?ids=all');
const festivalAch = new Set(categories.filter(c => festivalCategories.has(c.id)).flatMap(c => c.achievements.map(a => (typeof a === 'object' ? a.id : a))));
const achievements = await getMany('/achievements', await get('/achievements'));
achievements.forEach(a => (a.rewards || []).forEach(r => {
  if (r.type !== 'Item') return;
  mark(r.id, 'a');
  if (festivalAch.has(a.id)) mark(r.id, 'f');
}));

// ----- items → the skins and minis they unlock -----
const items = await getMany('/items', [...flags.keys()]);
const skins = {}, minis = {};
const add = (into, id, set) => { into[id] = [...new Set([...(into[id] || ''), ...set])].sort().join(''); };
items.forEach(it => {
  const f = flags.get(it.id);
  if (it.type === 'MiniPet' && it.details?.minipet_id) add(minis, it.details.minipet_id, f);
  if (it.default_skin) add(skins, it.default_skin, f);
  (it.details?.skins || []).forEach(s => add(skins, s, f));
});

festivalSkins.forEach(id => add(skins, id, 'f'));

await writeFile(new URL('../src/content/collectionSources.json', import.meta.url), JSON.stringify({ skins, minis }));
console.log(`Wrote sources for ${Object.keys(skins).length} skins and ${Object.keys(minis).length} minis`);
