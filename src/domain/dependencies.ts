import type { BitNames, Defs, Goal, RewardIndex } from './model';
import { wantedBits } from './progress';

// Achievements a goal depends on without listing them. Two kinds, both read from the API:
//  - prerequisites: the achievement stays locked until another one is finished
//  - reward items:  a collection step asks for an item that another achievement hands out
//    (Aurora: Awakening wants "Bloodstone Fen Hero", the reward for Bloodstone Fen Master)
// Found dependencies are followed in turn, so chains of any length surface as their definitions load.

const MAX_DEPTH = 4;
const MAX_DEPS = 60;
const LOCKED = ' stays locked until this is finished.';

export interface Dependencies {
  /** In the order to do them: deepest first. */
  ids: number[];
  /** For each dependency, the sentences explaining which achievement needs it and why. */
  reasons: Record<number, string[]>;
  /** Achievements named as alternatives, whose definitions are needed to name them. */
  alternatives: number[];
  /** For each dependency that rewards an item, the achievements asking for that item. */
  rewardsFor: Record<number, number[]>;
}

export function findDependencies(goal: Goal, defs: Defs, bitNames: BitNames, rewards: RewardIndex): Dependencies {
  const own = new Set(goal.sections.flatMap(s => s.achievements));
  const reasons: Record<number, string[]> = {};
  const depth: Record<number, number> = {};
  const alternatives = new Set<number>();
  const rewardsFor: Record<number, number[]> = {};
  const add = (dep: number, why: string, level: number) => {
    if (own.has(dep)) return false;
    if (!(dep in reasons)) {
      if (Object.keys(reasons).length >= MAX_DEPS) return false;
      reasons[dep] = [];
    }
    if (!reasons[dep].includes(why)) reasons[dep].push(why);
    depth[dep] = Math.max(depth[dep] || 0, level);
    return true;
  };

  let frontier: [number, number[]?][] = [...own].map(id => [id, goal.only?.[id]]);
  for (let level = 1; level <= MAX_DEPTH && frontier.length; level++) {
    const next: [number][] = [];
    frontier.forEach(([id, only]) => {
      const def = defs[id];
      if (!def) return;
      (def.prerequisites || []).forEach(pre => {
        if (pre !== id && add(pre, def.name + LOCKED, level)) next.push([pre]);
      });
      wantedBits(def, only).forEach(i => {
        const bit = def.bits![i];
        if (bit?.type !== 'Item' || bit.id == null) return;
        const item = bitNames[`${id}:${i}`]?.name || 'an item';
        // Two sources means either one will do: none is needed if the goal already has one,
        // otherwise list the first and name the other
        const sources = (rewards[bit.id] || []).filter(s => s !== id);
        if (!sources.length || sources.some(s => own.has(s))) return;
        const [source, other] = sources;
        if (other) alternatives.add(other);
        const alt = other ? ` (${defs[other]?.name || 'another achievement'} also gives it, so either one will do)` : '';
        if (add(source, `Rewards ${item}, which ${def.name} asks for${alt}.`, level)) {
          next.push([source]);
          if (!(rewardsFor[source] ||= []).includes(id)) rewardsFor[source].push(id);
        }
      });
    });
    // Only follow each achievement once
    frontier = next.filter(([id], i, all) => all.findIndex(([x]) => x === id) === i && depth[id] === level);
  }

  const ids = Object.keys(reasons).map(Number).sort((a, b) => depth[b] - depth[a]);
  // "X stays locked…" lines for one dependency read better as a single sentence
  const merged = Object.fromEntries(ids.map(dep => {
    const locks = reasons[dep].filter(r => r.endsWith(LOCKED)).map(r => r.slice(0, -LOCKED.length));
    const rest = reasons[dep].filter(r => !r.endsWith(LOCKED));
    const lockLine = locks.length > 1
      ? `${locks.slice(0, -1).join(', ')} and ${locks.at(-1)} stay locked until this is finished.`
      : locks.length ? locks[0] + LOCKED : null;
    return [dep, [lockLine, ...rest].filter((r): r is string => !!r)];
  }));
  return { ids, reasons: merged, alternatives: [...alternatives], rewardsFor };
}

/** The goal with a leading "Prerequisites" section when it depends on achievements it doesn't list. */
export function withDependencies(goal: Goal, defs: Defs, bitNames: BitNames, rewards: RewardIndex): Goal {
  const { ids, reasons, alternatives, rewardsFor } = findDependencies(goal, defs, bitNames, rewards);
  if (!ids.length) return goal;
  return {
    ...goal,
    sections: [{ title: 'Prerequisites', auto: true, achievements: ids, reasons, rewardsFor }, ...goal.sections],
    lookupIds: alternatives,
  };
}
