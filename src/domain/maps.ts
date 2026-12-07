import type { BitNames, Goal, ProgressContext } from './model';
import { bitState, countState } from './progress';
import { goalAchievementIds } from './goals';

// The API doesn't say where an achievement step happens, so objectives are placed on a map by
// reading their text: map names first ("…in Harathi Hinterlands"), then named areas and points of
// interest that only one map has ("Infernal Cape: …" → Ember Bay). Steps with no clue inherit
// their achievement's map, or the map most of their sibling steps landed on. Players can
// override any of it.

export const UNKNOWN_MAP = 'unknown';
export type MapId = number | typeof UNKNOWN_MAP;

export interface MapInfo { id: number; name: string; region: string }
/** Every explorable map, plus [areaName, mapId] for each sector and point of interest. */
export interface MapIndex { maps: MapInfo[]; areas: [string, number][] }

interface Hit { mapId: number; via: string | null }
export interface MapMatcher {
  mapsById: Record<number, MapInfo>;
  maps: MapInfo[];
  /** Looks for map names only. */
  findMap: (text?: string) => Hit | null;
  /** Looks for areas that only one map has. */
  findArea: (text?: string) => Hit | null;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const termRegex = (terms: string[]) => terms.length
  ? new RegExp(`(?:^|[^a-z0-9'])(${terms.sort((a, b) => b.length - a.length).map(escapeRe).join('|')})(?=$|[^a-z0-9'])`, 'g')
  : null;

// "Forge" is an area in Edge of the Mists, but in "Mystic Forge" it's part of a bigger name
const insideLongerName = (text: string, start: number, end: number) =>
  /[A-Z][\w']*\s$/.test(text.slice(0, start)) || /^\s[A-Z]/.test(text.slice(end));

export function buildMatcher(index: MapIndex): MapMatcher {
  // A few maps come back from the API without a name; an empty term would match everything
  const maps = index.maps.filter(m => m.name.trim().length >= 3);
  const mapByName = new Map(maps.map(m => [m.name.toLowerCase(), m.id]));
  const areaMaps = new Map<string, Set<number>>();
  const display = new Map<string, string>();
  index.areas.forEach(([name, mapId]) => {
    const k = name.toLowerCase();
    if (k.length < 5 || mapByName.has(k)) return;
    display.set(k, name);
    if (!areaMaps.has(k)) areaMaps.set(k, new Set());
    areaMaps.get(k)!.add(mapId);
  });
  const areaByName = new Map([...areaMaps].filter(([, ids]) => ids.size === 1).map(([k, ids]) => [k, [...ids][0]]));
  const mapRe = termRegex([...mapByName.keys()]);
  const areaRe = termRegex([...areaByName.keys()]);
  const cache = new Map<string, Hit | null>();

  const run = (re: RegExp | null, lookup: Map<string, number>, text: string | undefined, isArea: boolean): Hit | null => {
    if (!re || !text) return null;
    const lower = text.toLowerCase();
    re.lastIndex = 0;
    for (let m; (m = re.exec(lower));) {
      const start = m.index + m[0].length - m[1].length, end = start + m[1].length;
      re.lastIndex = start + 1;
      if (isArea && insideLongerName(text, start, end)) continue;
      return { mapId: lookup.get(m[1])!, via: isArea ? display.get(m[1]) ?? null : null };
    }
    return null;
  };
  const memo = (key: string, fn: () => Hit | null) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key)!; };

  return {
    mapsById: Object.fromEntries(maps.map(m => [m.id, m])),
    maps,
    findMap: text => memo('m' + text, () => run(mapRe, mapByName, text, false)),
    findArea: text => memo('a' + text, () => run(areaRe, areaByName, text, true)),
  };
}

// Steps like "Complete the Visions of Istan collection." finish on their own as the other
// collections are done, so they are not something to do on a map
const isMetaStep = (text?: string) => /^complete the .+ (collection|achievement)s?\.?$/i.test(text || '');

/** Why an objective landed on its map. */
export type Placement = 'text' | 'area' | 'achievement' | 'siblings' | 'category' | 'manual' | '';

export interface Objective {
  /** `a:<ach>` for a counted achievement, `b:<ach>:<bit>` for a collection step. */
  key: string;
  achId: number;
  achName: string;
  idx: number | null;
  name: string;
  hint?: string;
  goals: string[];
  mapId: MapId;
  how: Placement;
  via: string | null;
}

/** Map overrides the player set, keyed like Objective.key (or `a:<ach>` for a whole achievement). */
export type MapOverrides = Record<string, MapId>;

/** Every open objective across the goals, each placed on a map. */
export function locateObjectives({ goals, ctx, bitNames, matcher, categoryName, overrides }: {
  goals: Goal[];
  ctx: ProgressContext;
  bitNames: BitNames;
  matcher: MapMatcher;
  categoryName: (achId: number) => string | undefined;
  overrides: MapOverrides;
}): Objective[] {
  const out: Objective[] = [];
  const seen = new Set<number>();
  goals.forEach(goal => goalAchievementIds(goal).forEach(achId => {
    const def = ctx.defs[achId];
    if (!def || seen.has(achId)) return;
    seen.add(achId);
    const withAch = goals.filter(g => goalAchievementIds(g).includes(achId));
    const goalsFor = withAch.map(g => g.name);
    // Goals can pick just some bits (relics); a bit is listed for the goals that want it
    const goalsForBit = (idx: number) => withAch.filter(g => !g.only?.[achId] || g.only[achId].includes(idx)).map(g => g.name);

    // Where the achievement as a whole points
    const fromAch = matcher.findMap(def.name) || matcher.findMap(def.requirement) || matcher.findMap(def.description)
      || matcher.findArea(def.requirement) || matcher.findArea(def.description);
    const fromCat = matcher.findMap(categoryName(achId));

    const bits = def.bits || [];
    const items = bits.length
      ? bits.map((_, idx) => {
        const { name, hint } = bitNames[`${achId}:${idx}`] || { name: `Step ${idx + 1}`, hint: '' };
        const hit = matcher.findMap(name) || matcher.findMap(hint) || matcher.findArea(name) || matcher.findArea(hint);
        return { idx: idx as number | null, name, hint, hit, done: !!bitState(ctx, achId, idx), meta: isMetaStep(name) || isMetaStep(hint) };
      })
      : [{ idx: null, name: def.name, hint: def.requirement, hit: null, done: (() => { const c = countState(ctx, achId); return c.value >= c.max; })(), meta: false }];

    // Steps with no clue of their own go where most of their siblings went
    const votes: Record<number, number> = {};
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
      let mapId: MapId = UNKNOWN_MAP, how: Placement = '', via: string | null = null;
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
