import { store } from './storage';

// Mastery tracks, one goal per region. Ids, names and level counts come from /v2/masteries;
// level names, descriptions and point costs are loaded from the API when a goal is opened.
// /v2/account/masteries reports `level` as a 0-indexed reference to the highest level trained.

const REGIONS = [
  ['Tyria', 'Central Tyria', 'Core game', [[4, 'Pact Commander', 5], [5, 'Fractal Attunement', 4], [6, 'Legendary Crafting', 4]]],
  ['Maguuma', 'Heart of Thorns', 'Heart of Thorns and Living World Season 3', [
    [8, 'Gliding', 6], [1, 'Exalted Lore', 5], [2, 'Itzel Lore', 6], [3, 'Nuhoch Lore', 6], [13, 'Ancient Magics', 6], [12, 'Raids', 4],
  ]],
  ['Desert', 'Path of Fire', 'Path of Fire and Living World Season 4', [
    [14, 'Raptor Mount', 4], [15, 'Skimmer Mount', 5], [17, 'Springer Mount', 4], [18, 'Jackal Mount', 4], [16, 'Griffon Mount', 3],
    [20, 'Roller Beetle Mount', 3], [19, 'Crystal Champion', 4], [21, 'Skyscale Mount', 3],
  ]],
  ['Tundra', 'Icebrood Saga', 'The Icebrood Saga', [
    [22, 'Resilience Essence Manipulation', 4], [23, 'Raven Attunement', 4], [24, 'Vigilance Essence Manipulation', 4],
    [25, 'Valor Essence Manipulation', 4], [26, 'United Legions Waystation Synchronization', 6], [27, 'Dragon Slayer', 7],
  ]],
  ['Jade', 'End of Dragons', 'End of Dragons', [
    [33, 'Jade Bots', 5], [29, 'Skiff Piloting', 4], [31, 'Fishing', 5], [32, 'Arborstone Revitalization', 5], [30, 'Turtle Mount', 5],
  ]],
  ['Sky', 'Secrets of the Obscure', 'Secrets of the Obscure', [
    [36, 'Flight Training', 7], [37, 'Astral Ward', 6], [38, 'Heart of the Obscure Research', 5], [39, 'Inner Nayos', 5],
  ]],
  ['Wild', 'Janthir Wilds', 'Janthir Wilds', [
    [40, 'Homesteading', 7], [42, 'Lowland Kodan', 6], [43, 'Warclaw Mount', 5], [44, 'Mursaat Shadowcraft', 4],
  ]],
  ['Magic', 'Visions of Eternity', 'Visions of Eternity', [
    [45, 'Castoran Survivalist', 5], [46, 'Wild Castoran Magic', 6], [47, 'Skimmer Adaptation', 4], [48, 'Rift Amplification', 4],
  ]],
];

export const MASTERY_GOALS = REGIONS.map(([region, label, from, tracks]) => ({
  id: `mastery-${region.toLowerCase()}`,
  kind: 'Masteries',
  name: `${label} masteries`,
  subtitle: `Masteries · ${from}`,
  region,
  note: 'Each level costs mastery points from this region plus mastery experience. Training the levels in order also needs the story or achievements the track asks for.',
  sections: [],
  unlocks: tracks.map(([id, name, levels]) => ({ kind: 'mastery', id, name, levels })),
}));

const WEEK = 7 * 24 * 3600 * 1000;
let promise = null;
/** { [masteryId]: { requirement, levels: [{ name, description, icon, point_cost }] } }, cached for a week. */
export function loadMasteryDetails() {
  promise ??= (async () => {
    const cached = store.get('masteryDetails', null);
    if (cached && Date.now() - cached.at < WEEK) return cached.byId;
    const list = await fetch('https://api.guildwars2.com/v2/masteries?ids=all').then(r => r.json());
    const byId = Object.fromEntries(list.map(m => [m.id, {
      requirement: m.requirement,
      levels: m.levels.map(l => ({ name: l.name, description: l.description, icon: l.icon, points: l.point_cost })),
    }]));
    store.set('masteryDetails', { at: Date.now(), byId });
    return byId;
  })().catch(err => { promise = null; throw err; });
  return promise;
}
