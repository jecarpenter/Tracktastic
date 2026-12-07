import { store } from './storage';
import { bitState, countState } from './progress';
import { goalAchievementIds } from './goals';

// The API doesn't say where an achievement step happens, so objectives are placed on a map by
// reading their text: map names first ("…in Harathi Hinterlands"), then named areas and points of
// interest that only one map has ("Infernal Cape: …" → Ember Bay). Steps with no clue inherit
// their achievement's map, or the map most of their sibling steps landed on. Players can
// override any of it.

const API = 'https://api.guildwars2.com/v2';
const WEEK = 7 * 24 * 3600 * 1000;
const MAP_TYPES = new Set(['Public', 'Center', 'RedHome', 'BlueHome', 'GreenHome', 'EdgeOfTheMists']);
export const UNKNOWN_MAP = 'unknown';

async function pool(items, size, fn) {
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (i < items.length) { const n = i++; out[n] = await fn(items[n]).catch(() => null); }
  }));
  return out;
}

let indexPromise = null;
/** { maps: [{ id, name, region }], areas: [[areaName, mapId]] }, cached for a week. */
export function loadMapIndex(onProgress) {
  indexPromise ??= (async () => {
    const cached = store.get('mapIndex', null);
    if (cached && Date.now() - cached.at < WEEK) return cached;
    const ids = await fetch(`${API}/maps`).then(r => r.json());
    const pages = [];
    for (let i = 0; i < ids.length; i += 200) pages.push(fetch(`${API}/maps?ids=${ids.slice(i, i + 200).join(',')}`).then(r => r.json()));
    const all = (await Promise.all(pages)).flat()
      .filter(m => MAP_TYPES.has(m.type) && m.name?.trim())
      .map(m => ({ ...m, name: m.name.replace(/\s*\(Public\)$/, '') }));

    // One entry per map name: some maps exist twice, like "Lake Doric" and "Lake Doric (Public)"
    const byName = new Map();
    all.sort((a, b) => a.id - b.id).forEach(m => { if (!byName.has(m.name)) byName.set(m.name, m); });
    const maps = [...byName.values()];

    // The map list's floor and region don't always match where the world map files a map,
    // so try each of its floors, then look for it anywhere on the main Tyria floor
    let done = 0;
    let tyria = null;
    const findOnTyria = async id => {
      tyria ??= fetch(`${API}/continents/1/floors/1`).then(r => r.json()).catch(() => ({ regions: {} }));
      const floor = await tyria;
      for (const region of Object.values(floor.regions || {})) if (region.maps?.[id]) return region.maps[id];
      return null;
    };
    const details = await pool(maps, 8, async m => {
      try {
        if (m.continent_id == null || m.region_id == null) return null;
        const floors = [m.default_floor, ...(m.floors || []).filter(f => f !== m.default_floor)];
        for (const f of floors) {
          const r = await fetch(`${API}/continents/${m.continent_id}/floors/${f}/regions/${m.region_id}/maps/${m.id}`);
          if (r.ok) return r.json();
        }
        return m.continent_id === 1 ? findOnTyria(m.id) : null;
      } finally {
        onProgress?.(++done / maps.length);
      }
    });
    const areas = [];
    details.forEach((d, i) => {
      if (!d) return;
      const names = new Set([
        ...Object.values(d.sectors || {}).map(s => s.name),
        ...Object.values(d.points_of_interest || {}).map(p => p.name),
      ]);
      names.forEach(n => n && areas.push([n, maps[i].id]));
    });

    const index = {
      at: Date.now(),
      maps: maps.map(m => ({ id: m.id, name: m.name, region: m.region_name || '' })).sort((a, b) => a.name.localeCompare(b.name)),
      areas,
    };
    store.set('mapIndex', index);
    return index;
  })().catch(err => { indexPromise = null; throw err; });
  return indexPromise;
}

const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const termRegex = terms => terms.length
  ? new RegExp(`(?:^|[^a-z0-9'])(${terms.sort((a, b) => b.length - a.length).map(escapeRe).join('|')})(?=$|[^a-z0-9'])`, 'g')
  : null;

// "Forge" is an area in Edge of the Mists, but in "Mystic Forge" it's part of a bigger name
const insideLongerName = (text, start, end) =>
  /[A-Z][\w']*\s$/.test(text.slice(0, start)) || /^\s[A-Z]/.test(text.slice(end));

/** Turns text into a map id. `findMap` looks for map names only; `findArea` for areas unique to one map. */
export function buildMatcher(index) {
  // A few maps come back from the API without a name; an empty term would match everything
  const maps = index.maps.filter(m => m.name.trim().length >= 3);
  const mapByName = new Map(maps.map(m => [m.name.toLowerCase(), m.id]));
  const areaMaps = new Map();
  const display = new Map();
  index.areas.forEach(([name, mapId]) => {
    const k = name.toLowerCase();
    if (k.length < 5 || mapByName.has(k)) return;
    display.set(k, name);
    if (!areaMaps.has(k)) areaMaps.set(k, new Set());
    areaMaps.get(k).add(mapId);
  });
  const areaByName = new Map([...areaMaps].filter(([, ids]) => ids.size === 1).map(([k, ids]) => [k, [...ids][0]]));
  const mapRe = termRegex([...mapByName.keys()]);
  const areaRe = termRegex([...areaByName.keys()]);
  const cache = new Map();

  const run = (re, lookup, text, isArea) => {
    if (!re || !text) return null;
    const lower = text.toLowerCase();
    re.lastIndex = 0;
    for (let m; (m = re.exec(lower));) {
      const start = m.index + m[0].length - m[1].length, end = start + m[1].length;
      re.lastIndex = start + 1;
      if (isArea && insideLongerName(text, start, end)) continue;
      return { mapId: lookup.get(m[1]), via: isArea ? display.get(m[1]) : null };
    }
    return null;
  };
  const memo = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };

  return {
    mapsById: Object.fromEntries(maps.map(m => [m.id, m])),
    maps,
    findMap: text => memo('m' + text, () => run(mapRe, mapByName, text, false)),
    findArea: text => memo('a' + text, () => run(areaRe, areaByName, text, true)),
  };
}

// Steps like "Complete the Visions of Istan collection." finish on their own as the other
// collections are done, so they are not something to do on a map
const isMetaStep = text => /^complete the .+ (collection|achievement)s?\.?$/i.test(text || '');

/**
 * Every open objective across the goals, each with { mapId, how } where `how` says why it landed
 * there: 'text' (named its map), 'area' (named a place in it), 'achievement', 'siblings',
 * 'category', 'manual', or nothing for unknown.
 */
export function locateObjectives({ goals, ctx, bitNames, matcher, categoryName, overrides }) {
  const out = [];
  const seen = new Set();
  goals.forEach(goal => goalAchievementIds(goal).forEach(achId => {
    const def = ctx.defs[achId];
    if (!def || seen.has(achId)) return;
    seen.add(achId);
    const withAch = goals.filter(g => goalAchievementIds(g).includes(achId));
    const goalsFor = withAch.map(g => g.name);
    // Goals can pick just some bits (relics); a bit is listed for the goals that want it
    const goalsForBit = idx => withAch.filter(g => !g.only?.[achId] || g.only[achId].includes(idx)).map(g => g.name);

    // Where the achievement as a whole points
    const fromAch = matcher.findMap(def.name) || matcher.findMap(def.requirement) || matcher.findMap(def.description)
      || matcher.findArea(def.requirement) || matcher.findArea(def.description);
    const fromCat = matcher.findMap(categoryName(achId));

    const bits = def.bits || [];
    const items = bits.length
      ? bits.map((_, idx) => {
        const { name, hint } = bitNames[`${achId}:${idx}`] || { name: `Step ${idx + 1}`, hint: '' };
        const hit = matcher.findMap(name) || matcher.findMap(hint) || matcher.findArea(name) || matcher.findArea(hint);
        return { idx, name, hint, hit, done: !!bitState(ctx, achId, idx), meta: isMetaStep(name) || isMetaStep(hint) };
      })
      : [{ idx: null, name: def.name, hint: def.requirement, hit: null, done: (() => { const c = countState(ctx, achId); return c.value >= c.max; })(), meta: false }];

    // Steps with no clue of their own go where most of their siblings went
    const votes = {};
    items.forEach(it => { if (it.hit) votes[it.hit.mapId] = (votes[it.hit.mapId] || 0) + 1; });
    const [topMap, topVotes] = Object.entries(votes).sort((a, b) => b[1] - a[1])[0] || [];
    const hits = items.filter(it => it.hit).length;
    const fromSiblings = topMap && topVotes >= 2 && topVotes * 2 > hits ? +topMap : null;

    items.forEach(it => {
      if (it.done || it.meta) return;
      const wantedBy = it.idx == null ? goalsFor : goalsForBit(it.idx);
      if (!wantedBy.length) return;
      const key = it.idx == null ? `a:${achId}` : `b:${achId}:${it.idx}`;
      const override = overrides[key] ?? overrides[`a:${achId}`];
      let mapId = UNKNOWN_MAP, how = '', via = null;
      if (override != null) { mapId = override; how = 'manual'; }
      else if (it.hit) { mapId = it.hit.mapId; how = it.hit.via ? 'area' : 'text'; via = it.hit.via; }
      else if (fromAch) { mapId = fromAch.mapId; how = 'achievement'; }
      else if (fromSiblings) { mapId = fromSiblings; how = 'siblings'; }
      else if (fromCat) { mapId = fromCat.mapId; how = 'category'; }
      out.push({ key, achId, achName: def.name, idx: it.idx, name: it.name, hint: it.hint, goals: wantedBy, mapId, how, via });
    });
  }));
  return out;
}
