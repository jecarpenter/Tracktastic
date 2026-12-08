// Builds src/content/recipeTree.json: every way to make or buy each item in the recipe trees of the
// legendaries (crafting stations from the GW2 API, the Mystic Forge and vendors from the wiki's
// structured data). Anything with no entry is a leaf: bought on the trading post or earned in game.
// Run with `npm run recipes` after a game update; both sources are public, so no key is needed.
//
// Output: { items: {id: name}, currencies: {id: name}, recipes: {id: Option[]} } where an Option is
//   ['craft', outputQty, inputs, recipeId, disciplines, rating] | ['forge', outputQty, inputs]
//   | ['vendor', outputQty, inputs, vendorName]
// and an input is ['i' | 'c', id, qty] (item or wallet currency; currency 1 is coin, in copper).

import { writeFile } from 'node:fs/promises';

const API = 'https://api.guildwars2.com/v2';
const WIKI = 'https://wiki.guildwars2.com/api.php?format=json&formatversion=2&origin=*';
const UA = { 'User-Agent': 'Tracktastic recipe builder' };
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

// One SMW ask query, following its offset paging
const ask = async query => {
  const out = {};
  for (let offset = 0; offset !== undefined;) {
    await pause(300);
    const res = await fetch(`${WIKI}&action=ask&query=${encodeURIComponent(`${query}|limit=500|offset=${offset}`)}`, { headers: UA });
    const d = await res.json();
    // The wiki refuses queries over its size limit (about 15 alternatives) instead of answering part of them
    if (d.error) throw new Error(JSON.stringify(d.error).slice(0, 300));
    Object.assign(out, d.query?.results || {});
    offset = d['query-continue-offset'];
  }
  return out;
};
const first = v => (Array.isArray(v) ? v[0] : v);
const recordValue = (r, key) => first(r[key]?.item);

const roots = [...(await get('/legendaryarmory')), ...process.argv.slice(2).map(Number)];
const wallet = Object.fromEntries((await get('/currencies?ids=all')).map(c => [c.name, c.id]));
const currencies = Object.fromEntries(Object.entries(wallet).map(([n, id]) => [id, n]));
wallet.Coin = 1;

// Vendor costs name their currency; a name that isn't a wallet currency is an item
const itemIdByName = {};
const resolveNames = async names => {
  const todo = [...new Set(names)].filter(n => !(n in wallet) && !(n in itemIdByName));
  for (let i = 0; i < todo.length; i += 10) {
    const batch = todo.slice(i, i + 10);
    const res = await ask(`[[Has canonical name::${batch.join('||')}]][[Has context::Item]]|?Has game id|?Has canonical name`);
    Object.values(res).forEach(r => {
      const name = first(r.printouts['Has canonical name']), id = first(r.printouts['Has game id']);
      if (name && id && !itemIdByName[name]) itemIdByName[name] = id;
    });
    batch.forEach(n => { itemIdByName[n] ??= null; });
  }
};

const recipes = {};
const seen = new Set(roots);
let queue = [...roots];
const visit = (kind, id) => { if (kind === 'i' && !seen.has(id)) { seen.add(id); queue.push(id); } };
// The Mystic Forge has four slots and some recipes fill several with the same thing (3 × 250 crests), which
// the wiki lists slot by slot; one line per ingredient, with the amounts added up, reads better.
const merge = inputs => {
  const out = [];
  inputs.forEach(([k, i, q]) => { const same = out.find(x => x[0] === k && x[1] === i); if (same) same[2] += q; else out.push([k, i, q]); });
  return out;
};
const add = (id, option) => (recipes[id] ||= []).push([option[0], option[1], merge(option[2]), ...option.slice(3)]);

while (queue.length) {
  const batch = queue.splice(0, 50);

  // Crafting stations
  for (const id of batch) {
    const ids = await get(`/recipes/search?output=${id}`);
    if (!ids.length) continue;
    for (const r of await get(`/recipes?ids=${ids.join(',')}`)) {
      // Older responses list ingredients as { item_id, count }; newer ones as { type, id, count }
      const ingredients = r.ingredients.map(g => ({ type: g.type || 'Item', id: g.id ?? g.item_id, count: g.count }));
      if (r.guild_ingredients?.length || ingredients.some(g => g.type !== 'Item' && g.type !== 'Currency')) continue;
      const inputs = ingredients.map(g => [g.type === 'Item' ? 'i' : 'c', g.id, g.count]);
      add(id, ['craft', r.output_item_count, inputs, r.id, r.disciplines, r.min_rating]);
      inputs.forEach(([k, i]) => visit(k, i));
    }
  }

  // Mystic Forge, ten items per wiki query
  const chunks = [];
  for (let i = 0; i < batch.length; i += 10) chunks.push(batch.slice(i, i + 10).join('||'));
  const forge = {}, vendor = {};
  for (const ids of chunks) Object.assign(forge, await ask(`[[Has output game id::${ids}]][[Has recipe source::Mystic forge]]|?Has output game id|?Has output quantity|?Has ingredient with id`));
  for (const r of Object.values(forge)) {
    const p = r.printouts, id = first(p['Has output game id']);
    const inputs = (p['Has ingredient with id'] || [])
      .map(g => [recordValue(g, 'Has ingredient index'), recordValue(g, 'Has ingredient id'), recordValue(g, 'Has ingredient quantity')])
      .sort((a, b) => a[0] - b[0])
      .map(([, i, q]) => ['i', i, q]);
    if (!id || !inputs.length || inputs.some(([, i, q]) => !i || !q)) continue;
    add(id, ['forge', first(p['Has output quantity']) || 1, inputs]);
    inputs.forEach(([k, i]) => visit(k, i));
  }

  // Vendors
  for (const ids of chunks) Object.assign(vendor, await ask(`[[Sells item.Has game id::${ids}]]|?Sells item.Has game id=id|?Has item cost|?Has item quantity|?Has vendor`));
  const offers = Object.values(vendor);
  await resolveNames(offers.flatMap(o => (o.printouts['Has item cost'] || []).map(c => recordValue(c, 'Has item currency'))));
  const known = new Set();
  for (const o of offers) {
    const p = o.printouts, id = first(p.id);
    if (o.fulltext.includes('/historical')) continue; // vendors that are gone from the game
    const inputs = (p['Has item cost'] || []).map(c => {
      const name = recordValue(c, 'Has item currency'), qty = Number(String(recordValue(c, 'Has item value')).replace(/,/g, ''));
      return name in wallet ? ['c', wallet[name], qty] : itemIdByName[name] ? ['i', itemIdByName[name], qty] : null;
    });
    if (!id || !inputs.length || inputs.some(g => !g || !g[2])) continue;
    const out = first(p['Has item quantity']) || 1;
    const key = JSON.stringify([id, out, inputs]); // many vendors sell the same thing for the same price
    if (known.has(key)) continue;
    known.add(key);
    add(id, ['vendor', out, inputs, first(p['Has vendor'])?.fulltext || o.fulltext.split('#')[0]]);
    inputs.forEach(([k, i]) => visit(k, i));
  }
  process.stdout.write(`\r${seen.size - queue.length} / ${seen.size} items`);
}

// A random forge result is listed twice with the same ingredients: its best case (1 Mystic Clover) and
// its average (0.31). Only the average is a fair basis for planning, and the same odds hold for the item's
// other forge recipes (10 Mystic Crystals make about 3.1 clovers, not 10).
const averageRandomForges = all => {
  for (const options of Object.values(all)) {
    const forges = options.filter(o => o[0] === 'forge');
    const key = o => JSON.stringify(o[2]);
    // The best case of each pair goes; its odds are the average over the best case
    const best = forges.filter(o => forges.some(x => x[1] < o[1] && key(x) === key(o)));
    if (!best.length) continue;
    const odds = Math.min(...best.map(o => forges.find(x => x[1] < o[1] && key(x) === key(o))[1] / o[1]));
    const paired = new Set(best.map(key));
    best.forEach(o => options.splice(options.indexOf(o), 1));
    forges.filter(o => !paired.has(key(o))).forEach(o => { o[1] = +(o[1] * odds).toFixed(2); });
  }
};
averageRandomForges(recipes);

const items = {};
const all = [...seen];
for (let i = 0; i < all.length; i += 200) {
  (await get(`/items?ids=${all.slice(i, i + 200).join(',')}`)).forEach(it => { items[it.id] = it.name; });
}
await writeFile(new URL('../src/content/recipeTree.json', import.meta.url), JSON.stringify({ items, currencies, recipes }));
console.log(`\nWrote ${Object.keys(recipes).length} recipes for ${all.length} items`);
