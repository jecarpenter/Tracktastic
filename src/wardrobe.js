import { store } from './storage';

// Wardrobe collections: what exists comes from /v2/<catalog>?ids=all, what the account has
// unlocked from /v2/account/<...> (the "unlocks" permission). Player picks are kept in the
// manual ticks: `w:<type>:<id>` marks a wishlist entry, `wo:<type>:<id>` an unlock ticked by hand.

// [type, account endpoint, catalog endpoint, label, singular]
export const WARDROBE = [
  ['gliders', '/account/gliders', 'gliders', 'Glider skins', 'glider'],
  ['minis', '/account/minis', 'minis', 'Miniatures', 'miniature'],
  ['finishers', '/account/finishers', 'finishers', 'Finishers', 'finisher'],
  ['outfits', '/account/outfits', 'outfits', 'Outfits', 'outfit'],
  ['mountSkins', '/account/mounts/skins', 'mounts/skins', 'Mount skins', 'mount skin'],
  ['novelties', '/account/novelties', 'novelties', 'Novelties', 'novelty'],
  ['dyes', '/account/dyes', 'colors', 'Dyes', 'dye'],
];
const byType = Object.fromEntries(WARDROBE.map(w => [w[0], w]));

export const WARDROBE_GOALS = WARDROBE.map(([type, , , label, one]) => ({
  id: `wardrobe-${type.toLowerCase()}`,
  kind: 'Cosmetics',
  name: label,
  subtitle: `Wardrobe · every ${one} in the game`,
  wardrobe: type,
  note: `Star the ${label.toLowerCase()} you're after to build a wishlist; the goal tracks those. With no wishlist it tracks the whole collection.`,
  sections: [],
}));

const SLOT = { HeldItem: 'Held item', Chair: 'Chair', Music: 'Instrument', Tonic: 'Tonic', Misc: 'Toy' };
const MOUNT = { roller_beetle: 'Roller beetle', turtle: 'Siege turtle' };
const cap = s => s && s[0].toUpperCase() + s.slice(1);
const clean = s => (s || '').replace(/<[^>]+>/g, '').trim();

/** One catalog entry as the list shows it: { id, name, icon?, color?, tag? }. */
function trim(type, x) {
  const e = { id: x.id, name: x.name, icon: x.icon };
  if (type === 'mountSkins') e.tag = MOUNT[x.mount] || cap(x.mount);
  if (type === 'novelties') e.tag = SLOT[x.slot] || x.slot;
  if (type === 'finishers') e.hint = clean(x.unlock_details).slice(0, 160);
  if (type === 'dyes') { e.color = `rgb(${(x.cloth?.rgb || x.base_rgb).join(',')})`; e.tag = x.categories?.[2]; delete e.icon; }
  // The items that unlock it, so the inventory page can tell an unused unlock from a spare one
  const items = [...(x.unlock_items || []), x.item_id, x.unlock_item, x.item].filter(Boolean);
  if (items.length) e.items = items;
  return e;
}
const CATALOG_VERSION = 2; // bump when trim() keeps new fields

const WEEK = 7 * 24 * 3600 * 1000;
const loading = {};
/** The whole catalog for a collection, cached for a week. */
export function loadCatalog(type) {
  loading[type] ??= (async () => {
    const cached = store.get(`catalog:${type}`, null);
    if (cached && cached.v === CATALOG_VERSION && Date.now() - cached.at < WEEK) return cached.list;
    const raw = await fetch(`https://api.guildwars2.com/v2/${byType[type][2]}?ids=all`).then(r => {
      if (!r.ok) throw new Error(`The API returned ${r.status}`);
      return r.json();
    });
    // Unreleased entries come through with placeholder names like "((208738))"
    const list = raw.filter(x => x.name && !/^\(\(\d+\)\)$/.test(x.name.trim()) && !(type === 'dyes' && x.id === 1))
      .map(x => trim(type, x))
      .sort((a, b) => a.name.localeCompare(b.name));
    store.set(`catalog:${type}`, { at: Date.now(), v: CATALOG_VERSION, list });
    return list;
  })().catch(err => { loading[type] = null; throw err; });
  return loading[type];
}

/** How many entries a collection has, if its catalog has been loaded before. */
export const catalogSize = type => store.get(`catalog:${type}`, null)?.list.length || 0;

export const wishKey = (type, id) => `w:${type}:${id}`;
export const ownKey = (type, id) => `wo:${type}:${id}`;

export function wishlist(manual, type) {
  const prefix = `w:${type}:`;
  return Object.keys(manual).filter(k => k.startsWith(prefix)).map(k => +k.slice(prefix.length));
}

/** 'api' | 'manual' | '' for one entry. */
export function wardrobeState({ account, manual }, type, id) {
  if (account?.wardrobe?.[type]?.has(id)) return 'api';
  return manual[ownKey(type, id)] ? 'manual' : '';
}

/** { have, total, wished } for a wardrobe goal; the wishlist wins when there is one. */
export function wardrobeSummary(ctx, type) {
  const wish = wishlist(ctx.manual, type);
  if (wish.length) return { have: wish.filter(id => wardrobeState(ctx, type, id)).length, total: wish.length, wished: true };
  const unlocked = ctx.account?.wardrobe?.[type];
  const manualCount = Object.keys(ctx.manual).filter(k => k.startsWith(`wo:${type}:`)).length;
  return { have: unlocked ? unlocked.size : manualCount, total: catalogSize(type), wished: false };
}
