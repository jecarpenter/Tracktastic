import { store } from './storage';

// Everything a player can pick from: achievement groups, their categories, and a searchable
// name index of every achievement. Cached in the browser because the index takes ~45 requests.

const API = 'https://api.guildwars2.com/v2';
const WEEK = 7 * 24 * 3600 * 1000;
const catId = a => (typeof a === 'object' ? a.id : a);

let catalogPromise = null;
export function loadCatalog() {
  catalogPromise ??= (async () => {
    const cached = store.get('catalog', null);
    if (cached && Date.now() - cached.at < WEEK) return cached;
    const [groups, categories] = await Promise.all([
      fetch(`${API}/achievements/groups?ids=all`).then(r => r.json()),
      fetch(`${API}/achievements/categories?ids=all`).then(r => r.json()),
    ]);
    const catalog = {
      at: Date.now(),
      groups: groups
        .sort((a, b) => a.order - b.order)
        .map(g => ({ id: g.id, name: g.name, categories: g.categories })),
      categories: Object.fromEntries(categories.map(c => [c.id, {
        id: c.id, name: c.name, icon: c.icon, achievements: c.achievements.map(catId),
      }])),
    };
    store.set('catalog', catalog);
    return catalog;
  })().catch(err => { catalogPromise = null; throw err; });
  return catalogPromise;
}

let indexPromise = null;
/** [{ id, name, requirement, category }] for every categorised achievement. */
export function loadAchievementIndex(onProgress) {
  indexPromise ??= (async () => {
    const cached = store.get('achIndex', null);
    if (cached && Date.now() - cached.at < WEEK) return cached.list;
    const catalog = await loadCatalog();
    const categoryOf = {};
    Object.values(catalog.categories).forEach(c => c.achievements.forEach(id => { categoryOf[id] ??= c.id; }));
    const ids = Object.keys(categoryOf);
    const chunks = [];
    for (let i = 0; i < ids.length; i += 200) chunks.push(ids.slice(i, i + 200));
    let done = 0;
    const pages = await Promise.all(chunks.map(chunk =>
      fetch(`${API}/achievements?ids=${chunk.join(',')}`).then(r => r.json()).then(page => {
        onProgress?.(++done / chunks.length);
        return Array.isArray(page) ? page : [];
      }),
    ));
    const list = pages.flat().map(a => ({
      id: a.id,
      name: a.name,
      requirement: (a.requirement || a.description || '').replace(/\s+/g, ' ').slice(0, 160),
      category: categoryOf[a.id],
    }));
    store.set('achIndex', { at: Date.now(), list });
    return list;
  })().catch(err => { indexPromise = null; throw err; });
  return indexPromise;
}
