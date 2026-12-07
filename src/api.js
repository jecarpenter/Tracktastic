import { REQUIRED_PERMISSIONS } from './data';
import { WARDROBE } from './wardrobe';

const API = 'https://api.guildwars2.com/v2';

export async function getJSON(path, key) {
  // The API blocks the Authorization header cross-origin, so browser apps pass the key as a query param
  const url = API + path + (key ? (path.includes('?') ? '&' : '?') + 'access_token=' + encodeURIComponent(key) : '');
  const res = await fetch(url);
  // 206 = some ids invalid; 404 with "all ids provided are invalid" = none matched
  if (res.status === 404) {
    const body = await res.json().catch(() => ({}));
    if (/ids provided are invalid|no such id/i.test(body.text || '')) return [];
  }
  if (!res.ok && res.status !== 206) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.text || `${path.split('?')[0]} returned ${res.status}`);
  }
  return res.json();
}

const byIds = (path, ids) =>
  ids.length ? getJSON(`${path}?ids=${[...new Set(ids)].join(',')}`) : Promise.resolve([]);

// The API takes at most 200 ids per request
function chunks(ids) {
  const unique = [...new Set(ids)], out = [];
  for (let i = 0; i < unique.length; i += 200) out.push(unique.slice(i, i + 200));
  return out;
}
export const chunked = async (path, ids) => (await Promise.all(chunks(ids).map(c => byIds(path, c)))).flat();

/** Achievement definitions plus a display name for every collection step. */
export async function loadDefinitions(ids) {
  const list = await chunked('/achievements', ids);
  const defs = Object.fromEntries(list.map(a => [a.id, a]));

  const itemIds = [], skinIds = [];
  list.forEach(a => (a.bits || []).forEach(b => {
    if (b.type === 'Item') itemIds.push(b.id);
    if (b.type === 'Skin') skinIds.push(b.id);
  }));
  const [items, skins] = await Promise.all([chunked('/items', itemIds), chunked('/skins', skinIds)]);
  const names = {
    Item: Object.fromEntries(items.map(i => [i.id, i.name])),
    Skin: Object.fromEntries(skins.map(s => [s.id, s.name])),
  };

  const bitNames = {};
  list.forEach(a => (a.bits || []).forEach((b, i) => {
    const looked = names[b.type]?.[b.id];
    bitNames[`${a.id}:${i}`] = {
      name: looked || b.text || `${b.type} #${b.id}`,
      hint: looked && b.text ? b.text : '',
    };
  }));
  return { defs, bitNames };
}

/** Everything the tracker reads from the player's account. Sections the key can't see stay null. */
export async function syncAccount(key, achievementIds) {
  const token = await getJSON('/tokeninfo', key);
  const perms = new Set(token.permissions || []);
  const missing = REQUIRED_PERMISSIONS.filter(p => !perms.has(p));
  const canInv = perms.has('inventories');

  const jobs = {
    progress: perms.has('progression') && achievementIds.length
      ? Promise.all(chunks(achievementIds).map(c => getJSON('/account/achievements?ids=' + c.join(','), key))).then(p => p.flat())
      : null,
    wallet: perms.has('wallet') ? getJSON('/account/wallet', key) : null,
    materials: canInv ? getJSON('/account/materials', key) : null,
    bank: canInv ? getJSON('/account/bank', key) : null,
    shared: canInv ? getJSON('/account/inventory', key) : null,
    // Bags need "inventories"; elite spec training needs "builds"
    chars: perms.has('characters') ? getJSON('/characters?ids=all', key) : null,
    // Which expansions the account owns
    info: getJSON('/account', key).catch(() => null),
    armory: canInv && perms.has('unlocks') ? getJSON('/account/legendaryarmory', key).catch(() => []) : null,
    mounts: perms.has('unlocks') ? getJSON('/account/mounts/types', key).catch(() => []) : null,
    recipes: perms.has('unlocks') ? getJSON('/account/recipes', key).catch(() => null) : null,
    masteries: perms.has('progression') ? getJSON('/account/masteries', key).catch(() => null) : null,
    masteryPoints: perms.has('progression') ? getJSON('/account/mastery/points', key).catch(() => null) : null,
    // Wardrobe unlocks, one list of ids per collection (finishers come as { id })
    wardrobe: perms.has('unlocks')
      ? Promise.all(WARDROBE.map(([type, path]) => getJSON(path, key).then(l => [type, new Set(l.map(x => x?.id ?? x))]).catch(() => [type, null])))
        .then(Object.fromEntries)
      : null,
  };
  const r = Object.fromEntries(
    await Promise.all(Object.entries(jobs).map(async ([k, p]) => [k, p ? await p : null])),
  );

  // Elite spec training id â†’ names of the characters that have it fully trained
  let specs = null;
  if (perms.has('builds') && r.chars) {
    specs = {};
    r.chars.forEach(c => (c.training || []).forEach(t => {
      if (t.done) (specs[t.id] ||= []).push(c.name);
    }));
  }

  // owned: item id â†’ total held; stacks: every stack and where it sits, for the inventory page
  let owned = null, stacks = null;
  if (r.materials || r.bank || r.shared || (canInv && r.chars)) {
    owned = {};
    stacks = [];
    const add = where => s => {
      if (!s?.id || !s.count) return;
      owned[s.id] = (owned[s.id] || 0) + s.count;
      stacks.push({ id: s.id, count: s.count, where, binding: s.binding || '', skin: s.skin });
    };
    (r.materials || []).forEach(add('Material storage'));
    (r.bank || []).forEach(add('Bank'));
    (r.shared || []).forEach(add('Shared slots'));
    (r.chars || []).forEach(c => (c.bags || []).forEach(b => b && (b.inventory || []).forEach(add(c.name))));
  }

  return {
    name: token.name,
    missing,
    syncedAt: new Date(),
    progress: r.progress && Object.fromEntries(r.progress.map(p => [p.id, p])),
    wallet: r.wallet && Object.fromEntries(r.wallet.map(c => [c.id, c.value])),
    owned,
    stacks,
    armory: r.armory && new Set(r.armory.map(a => a.id)),
    mounts: r.mounts && new Set(r.mounts),
    recipes: r.recipes && new Set(r.recipes),
    specs,
    access: r.info?.access ? new Set(r.info.access) : null,
    characters: r.chars && r.chars.map(c => ({ name: c.name, profession: c.profession, level: c.level, crafting: c.crafting || [] })),
    wardrobe: r.wardrobe,
    // Mastery id â†’ number of levels trained (the API gives the 0-based index of the highest one)
    masteries: r.masteries && Object.fromEntries(r.masteries.map(m => [m.id, (m.level ?? -1) + 1])),
    // Region â†’ { earned, spent }
    masteryPoints: r.masteryPoints?.totals && Object.fromEntries(r.masteryPoints.totals.map(t => [t.region, t])),
  };
}
