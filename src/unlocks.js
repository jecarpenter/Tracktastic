import { store } from './storage';
import { ARSENAL_ACH, buildSlots, LOWLAND_SPEAR, weaponNeeds, WEAPONMASTER_ACH } from './builds';

// Build unlocks a player can collect into a goal: relics, elite specializations (and the weapons
// they open up), and the food and utility consumables builds ask for.
//
// - Relics: the "Relics—… Set N" achievements have one bit per relic, so a relic counts as
//   unlocked when its bit is done. The goal keeps the set achievements plus `only` (which bits).
// - Elite specs: /characters training shows which characters have the spec fully trained
//   (needs the "builds" permission).
// - Food and utility: counted across bank, material storage and inventories, against a target.

const API = 'https://api.guildwars2.com/v2';
const WEEK = 7 * 24 * 3600 * 1000;
const get = path => fetch(API + path).then(r => r.json());
const stripTags = s => (s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

export const RELIC_SETS = [7685, 8550, 7686, 7684, 7960, 8363, 8446, 8725, 8959, 9101, 9266, 9361];

// [itemId, recipeId] picked from the level 80 Chef and crafting recipes builds commonly use.
// (The ascended Sous-Vide steaks, flatbreads and oyster soups are left out: the API's craftable
// versions are Gourmet Feasts for a group, not single servings.)
export const CONSUMABLES = {
  Food: [
    [86997, 12661], [41569, 7230], [12485, 3015], [12467, 3124], [96578, 13842], [97767, 13699],
    [95942, 13675], [87076, 12658], [12471, 3079], [72575, 10747], [12464, 3120],
  ],
  Utility: [
    [9443, 5401], [67530, 9896], [9476, 4438], [67524, 9897], [48917, 7839], [48916, 7841], [48915, 7840],
    [67528, 9900], [9461, 4485], [67529, 9899], [81157, 12045], [81079, 12049], [72510, 10959], [73191, 10972],
    [76833, 10709], [89157, 12950], [43451, 7233], [77567, 11749],
  ],
};

// Bump when the lists above change so browsers drop their cached copy
const CATALOG_VERSION = 2;

let promise = null;
/** { relics, specs, consumables }, cached for a week. */
export function loadUnlockCatalog() {
  promise ??= (async () => {
    const cached = store.get('unlockCatalog', null);
    if (cached && cached.v === CATALOG_VERSION && Date.now() - cached.at < WEEK) return cached;

    const consumableIds = Object.values(CONSUMABLES).flat();
    const [sets, professions, recipes] = await Promise.all([
      get(`/achievements?ids=${RELIC_SETS.join(',')}`),
      get('/professions?ids=all&v=latest'),
      get(`/recipes?ids=${consumableIds.map(c => c[1]).join(',')}`),
    ]);

    const relicItemIds = sets.flatMap(s => (s.bits || []).filter(b => b.type === 'Item').map(b => b.id));
    const eliteIds = professions.flatMap(p => p.specializations);
    const [relicItems, consumableItems, specs] = await Promise.all([
      chunkedGet('/items', relicItemIds),
      chunkedGet('/items', consumableIds.map(c => c[0])),
      chunkedGet('/specializations', eliteIds),
    ]);
    const itemById = Object.fromEntries([...relicItems, ...consumableItems].map(i => [i.id, i]));
    const recipeById = Object.fromEntries(recipes.map(r => [r.id, r]));

    const order = id => RELIC_SETS.indexOf(id);
    const relics = sets.sort((a, b) => order(a.id) - order(b.id)).flatMap(set => (set.bits || []).map((b, bit) => {
      const item = itemById[b.id];
      return item && {
        key: `${set.id}:${bit}`, ach: set.id, bit, set: set.name.replace(/^Relics—/, ''),
        name: item.name, icon: item.icon, effect: stripTags(item.description), hint: b.text || '',
      };
    }).filter(Boolean));

    const eliteSpecs = professions.flatMap(p => p.training
      .filter(t => t.category === 'EliteSpecializations')
      .map(t => {
        const spec = specs.find(s => s.elite && s.profession === p.id && s.name === t.name);
        const weapons = spec ? Object.entries(p.weapons).filter(([, w]) => w.specialization === spec.id).map(([w]) => w) : [];
        return { training: t.id, name: t.name, profession: p.name, icon: spec?.icon || p.icon, weapons };
      }));

    const consumables = Object.entries(CONSUMABLES).flatMap(([group, list]) => list.map(([id, recipeId]) => {
      const item = itemById[id];
      const recipe = recipeById[recipeId];
      return item && {
        id, group, name: item.name, icon: item.icon,
        effect: stripTags(item.details?.description || item.description),
        recipe: recipe && {
          id: recipe.id, rating: recipe.min_rating, disciplines: recipe.disciplines,
          learned: (recipe.flags || []).includes('LearnedFromItem'),
        },
      };
    }).filter(Boolean));

    const catalog = { v: CATALOG_VERSION, at: Date.now(), relics, specs: eliteSpecs, consumables };
    store.set('unlockCatalog', catalog);
    return catalog;
  })().catch(err => { promise = null; throw err; });
  return promise;
}

async function chunkedGet(path, ids) {
  const unique = [...new Set(ids)], out = [];
  for (let i = 0; i < unique.length; i += 200) out.push(get(`${path}?ids=${unique.slice(i, i + 200).join(',')}`));
  return (await Promise.all(out)).flat().filter(x => x && x.id);
}

/**
 * A goal made of picked unlocks. Relics ride on their set achievements; the rest are `unlocks`.
 * With `build` ({ profession, elite, sets }), the weapon unlocks its weapons need are added too.
 */
export function newUnlockGoal(name, { relics = [], specs = [], consumables = [], build = null }, need) {
  const sections = [], only = {};
  relics.forEach(r => {
    let section = sections.find(s => s.title === 'Relics');
    if (!section) sections.push(section = { title: 'Relics', achievements: [] });
    if (!section.achievements.includes(r.ach)) section.achievements.push(r.ach);
    (only[r.ach] ||= []).push(r.bit);
  });
  const needs = build ? weaponNeeds(build) : {};
  const weaponAchs = [needs.weaponmaster && WEAPONMASTER_ACH, needs.arsenal && ARSENAL_ACH].filter(Boolean);
  if (weaponAchs.length) sections.push({ title: 'Weapon unlocks', achievements: weaponAchs });

  const weapons = build ? buildSlots(build).length : 0;
  const parts = build
    ? [[build.elite || 'Core', build.profession].join(' '), weapons && `${weapons} weapon${weapons === 1 ? '' : 's'}`,
      relics.length && `${relics.length} relic${relics.length === 1 ? '' : 's'}`]
    : [
      relics.length && `${relics.length} relic${relics.length === 1 ? '' : 's'}`,
      specs.length && `${specs.length} elite spec${specs.length === 1 ? '' : 's'}`,
    ];
  parts.push(consumables.length && `${consumables.length} consumable${consumables.length === 1 ? '' : 's'}`);
  return {
    id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    type: 'custom',
    kind: 'Build',
    name: name.trim() || (build ? `${build.elite || 'Core'} ${build.profession}` : 'My build'),
    subtitle: parts.filter(Boolean).join(' · '),
    sections,
    only,
    build,
    unlocks: [
      ...specs.map(s => ({ kind: 'spec', ...s })),
      ...(needs.spear ? [LOWLAND_SPEAR] : []),
      ...consumables.map(c => ({ kind: 'item', ...c, need })),
    ],
  };
}
