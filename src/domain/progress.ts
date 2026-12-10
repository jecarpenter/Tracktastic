import type {
  AchievementDef, CraftUnlock, Goal, ItemUnlock, MasteryUnlock, ProgressContext, Source, SpecUnlock, Step, Unlock,
} from './model';
import { wardrobeSummary } from './wardrobe';
import { gearState, upgradeState } from './gear';

// Progress rules. A step counts as done when the API says so ('api') or the player ticked it
// ('manual'). Manual ticks are keyed by what they tick, so two goals sharing it share the tick:
//   b:<ach>:<bit>      a collection step          c:<ach>          progress on a counted achievement
//   s:<goal>:<step>    a goal's own step          n:<goal>:<item>  a stock-up target
//   m:<mastery>        mastery levels trained     cr:<discipline>  crafting discipline at its target
//   u:<goal>:spec:<id> an elite spec

const num = (v: unknown) => Number(v) || 0;

export function bitState({ account, manual }: ProgressContext, achId: number, idx: number): Source {
  const p = account?.progress?.[achId];
  if (p && (p.done || (p.bits || []).includes(idx))) return 'api';
  if (manual[`b:${achId}:${idx}`]) return 'manual';
  return '';
}

export function countState({ defs, account, manual }: ProgressContext, achId: number) {
  const max = defs[achId]?.tiers?.at(-1)?.count || 1;
  const p = account?.progress?.[achId];
  const api = p ? (p.done ? max : Math.min(p.current || 0, max)) : 0;
  const mine = Math.min(num(manual[`c:${achId}`]), max);
  return { max, api, value: Math.max(api, mine) };
}

/** Bit indexes that count for this goal: all of them, or just the ones the goal picked (`goal.only`). */
export function wantedBits(def: AchievementDef | undefined, only?: number[]): number[] {
  const all = (def?.bits || []).map((_, i) => i);
  return only ? all.filter(i => only.includes(i)) : all;
}

export function achProgress(ctx: ProgressContext, achId: number, only?: number[]) {
  const def = ctx.defs[achId];
  if (!def) return { cur: 0, max: 1 };
  if (!def.bits?.length) {
    const c = countState(ctx, achId);
    return { cur: c.value, max: c.max };
  }
  const bits = wantedBits(def, only);
  return { cur: bits.filter(i => bitState(ctx, achId, i)).length, max: bits.length || 1 };
}

export interface MasteryState { done: boolean; source: Source; have: number; need: number; api: number; tickKey: string }
export interface CraftState { done: boolean; source: Source; have: number | null; need: number; who: string; tickKey: string }
export interface SpecState { done: boolean; source: Source; trainedOn: string[]; tickKey?: string; noApi?: boolean }
export interface ItemState { done: boolean; source: Source; have: number | null; need: number; needKey: string; learned: boolean | null }

export function masteryState({ account, manual }: ProgressContext, u: MasteryUnlock): MasteryState {
  // Levels trained; ticks are kept per mastery so every goal holding it agrees
  const tickKey = `m:${u.id}`;
  const api = account?.masteries ? Math.min(account.masteries[u.id] || 0, u.levels) : 0;
  const have = Math.max(api, Math.min(num(manual[tickKey]), u.levels));
  const done = have >= u.levels;
  return { done, source: done ? (api >= u.levels ? 'api' : 'manual') : '', have, need: u.levels, api, tickKey };
}

export function craftState({ account, manual }: ProgressContext, u: CraftUnlock): CraftState {
  // Highest rating any character has in the discipline; a tick stands in for the whole level
  const tickKey = `cr:${u.discipline}`;
  let best: number | null = null, who = '';
  (account?.characters || []).forEach(c => c.crafting.forEach(d => {
    if (d.discipline === u.discipline && d.rating > (best || 0)) { best = d.rating; who = c.name; }
  }));
  if (account?.characters && best == null) best = 0;
  const api = best != null && best >= u.rating;
  const done = api || !!manual[tickKey];
  return { done, source: api ? 'api' : done ? 'manual' : '', have: best, need: u.rating, who, tickKey };
}

export function specState({ account, manual }: ProgressContext, goal: Goal, u: SpecUnlock): SpecState {
  const tickKey = `u:${goal.id}:spec:${u.training}`;
  const trainedOn = account?.specs?.[u.training] || [];
  if (trainedOn.length) return { done: true, source: 'api', trainedOn };
  return { done: !!manual[tickKey], source: manual[tickKey] ? 'manual' : '', trainedOn, tickKey, noApi: !!account && !account.specs };
}

/** How many of an item the account holds against the goal's target. */
export function itemState({ account, manual }: ProgressContext, goal: Goal, u: ItemUnlock): ItemState {
  const needKey = `n:${goal.id}:${u.id}`;
  const need = num(manual[needKey]) || u.need || 1;
  const have = account?.owned ? account.owned[u.id] || 0 : null;
  const learned = u.recipe?.learned && account?.recipes ? account.recipes.has(u.recipe.id) : null;
  const done = have != null && have >= need;
  return { done, source: done ? 'api' : '', have, need, needKey, learned };
}

/** Where any unlock stands, for code that treats them alike (summaries, counts). */
export function unlockDone(ctx: ProgressContext, goal: Goal, u: Unlock): { done: boolean; fraction: number } {
  switch (u.kind) {
    case 'mastery': { const s = masteryState(ctx, u); return { done: s.done, fraction: Math.min(s.have / s.need, 1) }; }
    case 'craft': { const s = craftState(ctx, u); return { done: s.done, fraction: s.done ? 1 : s.have != null ? Math.min(s.have / s.need, 1) : 0 }; }
    case 'spec': { const s = specState(ctx, goal, u); return { done: s.done, fraction: s.done ? 1 : 0 }; }
    case 'item': {
      const s = itemState(ctx, goal, u);
      return { done: s.done, fraction: s.done ? 1 : s.have != null ? Math.min(s.have / s.need, 1) : 0 };
    }
    case 'gear': { const s = gearState(ctx, goal, u); return { done: s.done, fraction: s.fraction }; }
    case 'upgrade': { const s = upgradeState(ctx, goal, u); return { done: s.done, fraction: s.done ? 1 : (s.have || 0) / s.need }; }
  }
}

export function stepState(ctx: ProgressContext, goal: Goal, step: Step): Source {
  const [id, , , itemId] = step;
  const { account, manual } = ctx;
  // Having the mount or item means every step on the way to it is behind you
  if (goalOwned(ctx, goal)) return 'api';
  if (manual[`s:${goal.id}:${id}`]) return 'manual';
  if (itemId && account?.owned?.[itemId]) return 'api';
  return '';
}

/**
 * Whether the account already has what the goal unlocks (a mount, a legendary). Those are one-time
 * unlocks, so the goal is done however it was got: another route's collections don't matter any more.
 */
export function goalOwned({ account }: ProgressContext, goal: Goal): boolean {
  if (goal.mountType) return !!account?.mounts?.has(goal.mountType);
  return [goal.itemId, ...(goal.itemIds || [])].some(id => id && (account?.armory?.has(id) || account?.owned?.[id]));
}

export interface GoalSummary {
  done: number;
  total: number;
  unlocksDone: number;
  unlocksTotal: number;
  steps: number;
  stepMax: number;
  pct: number;
  /** The account already has what the goal unlocks, so its collections and steps count as done. */
  owned: boolean;
}

export function goalSummary(ctx: ProgressContext, goal: Goal): GoalSummary {
  if (goal.wardrobe) {
    const w = wardrobeSummary(ctx, goal.wardrobe);
    const pct = w.total ? Math.min(100, Math.round((100 * w.have) / w.total)) : 0;
    return { done: 0, total: 0, unlocksDone: 0, unlocksTotal: 0, steps: 0, stepMax: 0, pct, owned: false };
  }
  // Each achievement counts equally, so a 40-step collection doesn't drown out a 3-step one.
  // Once the account has the mount or item, the collections that lead to it are done with.
  const owned = goalOwned(ctx, goal);
  const ids = goal.sections.flatMap(s => s.achievements);
  let done = 0, frac = 0;
  ids.forEach(id => {
    const p = achProgress(ctx, id, goal.only?.[id]);
    const full = owned || p.cur >= p.max;
    frac += full ? 1 : p.cur / p.max;
    if (full) done++;
  });
  // Unlocks count one each; a half-stocked consumable counts as half
  let unlocksDone = 0;
  (goal.unlocks || []).forEach(u => {
    const st = unlockDone(ctx, goal, u);
    if (st.done) unlocksDone++;
    frac += st.fraction;
  });
  const parts = ids.length + (goal.unlocks?.length || 0);
  const steps = (goal.steps || []).filter(s => stepState(ctx, goal, s)).length;
  return {
    done, total: ids.length,
    unlocksDone, unlocksTotal: goal.unlocks?.length || 0,
    // Goals made only of steps (legendaries with no collections) go by their steps
    pct: parts ? Math.round((100 * frac) / parts) : goal.steps?.length ? Math.round((100 * steps) / goal.steps.length) : 0,
    steps, stepMax: goal.steps?.length || 0,
    owned,
  };
}

export function materialHave({ account }: ProgressContext, kind: 'item' | 'currency', id: number): number | null {
  const pool = kind === 'currency' ? account?.wallet : account?.owned;
  return pool ? pool[id] || 0 : null;
}
