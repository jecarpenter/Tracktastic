// Builds src/content/rewardIndex.json: item id → ids of the achievements that reward that item.
// A collection step that asks for such an item depends on finishing the rewarding achievement
// first (Aurora: Awakening's "Bloodstone Fen Hero" is the reward of Bloodstone Fen Master).
// Run with `npm run rewards` after a game update; the API is public, so no key is needed.

import { writeFile } from 'node:fs/promises';

const API = 'https://api.guildwars2.com/v2';
const get = async path => {
  for (let tries = 0; ; tries++) {
    const res = await fetch(API + path);
    if (res.ok || res.status === 206) return res.json();
    if (tries >= 3) throw new Error(`${path} returned ${res.status}`);
    await new Promise(r => setTimeout(r, 1000 * (tries + 1)));
  }
};

const ids = await get('/achievements');
const index = {};
// Also src/content/itemUses.json: which achievements ask for an item (or a skin) as a collection step,
// so the inventory page can say "keep this, Collection X still wants it"
const uses = { items: {}, skins: {} };
for (let i = 0; i < ids.length; i += 200) {
  const page = await get(`/achievements?ids=${ids.slice(i, i + 200).join(',')}`);
  page.forEach(a => (a.rewards || []).forEach(r => {
    if (r.type === 'Item') (index[r.id] ||= []).push(a.id);
  }));
  page.forEach(a => (a.bits || []).forEach(b => {
    const into = b.type === 'Item' ? uses.items : b.type === 'Skin' ? uses.skins : null;
    if (into && !(into[b.id] ||= []).includes(a.id)) into[b.id].push(a.id);
  }));
  process.stdout.write(`\r${Math.min(i + 200, ids.length)} / ${ids.length} achievements`);
}

// Items handed out by many achievements (chests, generic currencies) say nothing about what a
// collection step needs, so only keep items that come from at most two achievements.
let kept = Object.fromEntries(Object.entries(index).filter(([, a]) => a.length <= 2));

// Only an item you can't simply buy or craft makes the achievement a real requirement: drop
// tradeable items (Glob of Ectoplasm) and anything with a crafting recipe (Lesser Vision Crystal).
const itemIds = Object.keys(kept);
const bound = new Set();
for (let i = 0; i < itemIds.length; i += 200) {
  const items = await get(`/items?ids=${itemIds.slice(i, i + 200).join(',')}`);
  items.forEach(it => {
    if ((it.flags || []).some(f => f === 'AccountBound' || f === 'SoulbindOnAcquire')) bound.add(String(it.id));
  });
}
const craftable = new Set();
for (const id of bound) {
  const recipes = await get(`/recipes/search?output=${id}`);
  if (recipes.length) craftable.add(id);
}
const dropped = itemIds.length - bound.size + craftable.size;
kept = Object.fromEntries(Object.entries(kept).filter(([id]) => bound.has(id) && !craftable.has(id)));
console.log(`\nDropped ${dropped} tradeable or craftable items`);
const out = new URL('../src/content/rewardIndex.json', import.meta.url);
await writeFile(out, JSON.stringify(kept));
await writeFile(new URL('../src/content/itemUses.json', import.meta.url), JSON.stringify(uses));
console.log(`Wrote ${Object.keys(uses.items).length} collection items and ${Object.keys(uses.skins).length} collection skins`);
console.log(`\nWrote ${Object.keys(kept).length} reward items (skipped ${Object.keys(index).length - Object.keys(kept).length} in all)`);
