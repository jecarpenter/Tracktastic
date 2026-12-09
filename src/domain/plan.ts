import type { Goal, ProgressContext, Step, Unlock } from './model';
import { achProgress, goalOwned, stepState, unlockDone } from './progress';

// A goal as one ordered list: what to do first, what to start early because it only moves with
// resets, the collections in the order their prerequisites allow, the unlocks, and the crafting.
// Everything comes from data the goal already has, so the order follows the game's own rules.

/** Where a plan step leads in the goal page, for a "Show" link. */
export type PlanView = 'achievements' | 'unlocks' | 'crafting' | 'recipe';

export interface PlanItem {
  key: string;
  title: string;
  detail?: string;
  done: boolean;
  /** An ongoing reminder (a time gate) rather than something to tick off. */
  ongoing?: boolean;
  /** Names of unfinished prerequisites; the step can't start until they're done. */
  lockedBy?: string[];
  /** Progress like "3 / 14", for collections. */
  progress?: { cur: number; max: number };
  view?: PlanView;
}

export interface PlanPhase { id: 'start' | 'early' | 'collect' | 'unlock' | 'make'; title: string; hint: string; items: PlanItem[] }

export interface GoalPlan {
  phases: PlanPhase[];
  /** The first step that can be done now. */
  next: PlanItem | null;
  done: number;
  total: number;
}

/** What the shopping list adds: the once-a-day crafts and whether the materials are all in hand. */
export interface PlanExtras {
  daily?: { name: string; left: number; madeToday: boolean | null }[];
  materials?: { left: number; summary: string };
}

const REWARD = /^Reward for (.+?)(?: \(|$)/;

/** Where a goal step comes from: the achievement that rewards it, or the item to craft. */
export type StepTarget = { kind: 'achievement'; id: number } | { kind: 'item'; id: number };

/**
 * The achievement a step is the reward for (named in its detail, or rewarding its item), else its item for the
 * recipe, else nothing to point at.
 */
export function stepTarget(ctx: ProgressContext, goal: Goal, step: Step): StepTarget | null {
  const ids = [...new Set(goal.sections.flatMap(s => s.achievements))];
  const named = REWARD.exec(step[2])?.[1];
  const byName = named && ids.find(id => ctx.defs[id]?.name === named);
  if (byName) return { kind: 'achievement', id: byName };
  const item = step[3];
  const byReward = item && ids.find(id => ctx.defs[id]?.rewards?.some(r => r.type === 'Item' && r.id === item));
  if (byReward) return { kind: 'achievement', id: byReward };
  return item ? { kind: 'item', id: item } : null;
}

function unlockTitle(u: Unlock): string {
  switch (u.kind) {
    case 'mastery': return `Train ${u.name} (${u.levels} levels)`;
    case 'craft': return `${u.discipline} to ${u.rating}`;
    case 'spec': return `Unlock ${u.name}`;
    case 'item': return `Stock ${u.need} ${u.name}`;
  }
}

/**
 * The goal's steps in a sensible order, or null for goals that are a list rather than a sequence
 * (wardrobe collections, builds).
 */
export function goalPlan(ctx: ProgressContext, goal: Goal, extras: PlanExtras = {}): GoalPlan | null {
  if (goal.wardrobe || goal.build) return null;
  const owned = goalOwned(ctx, goal);
  const steps = goal.steps || [];
  const makesItem = !!(goal.itemId || goal.itemIds?.length);

  // ----- the goal's own steps: leading unlock steps first, collection rewards after their collection, the rest is crafting -----
  const stepItem = (s: Step): PlanItem => ({
    key: `s:${s[0]}`, title: s[1], detail: s[2], done: owned || !!stepState(ctx, goal, s), view: 'crafting',
  });
  const firstMade = steps.findIndex(s => s[3] || REWARD.test(s[2]));
  const lead = makesItem ? steps.slice(0, firstMade < 0 ? 0 : firstMade).filter(s => !s[3] && !REWARD.test(s[2])) : steps;
  const rewards = makesItem ? steps.filter(s => REWARD.test(s[2])) : [];
  const making = makesItem ? steps.filter(s => !lead.includes(s) && !rewards.includes(s)) : [];

  // ----- collections, each after its prerequisites (a stable topological sort over the goal's own) -----
  const ids = [...new Set(goal.sections.flatMap(s => s.achievements))];
  const inGoal = new Set(ids);
  const sectionOf = new Map(goal.sections.flatMap(s => s.achievements.map(a => [a, s.title] as const)));
  const ordered: number[] = [];
  const seen = new Set<number>();
  const visit = (id: number, path: Set<number>) => {
    if (seen.has(id) || path.has(id)) return;
    path.add(id);
    (ctx.defs[id]?.prerequisites || []).filter(p => inGoal.has(p)).forEach(p => visit(p, path));
    seen.add(id);
    ordered.push(id);
  };
  ids.forEach(id => visit(id, new Set()));

  const isDone = (id: number) => {
    if (inGoal.has(id) || ctx.defs[id]) { const p = achProgress(ctx, id, goal.only?.[id]); return p.cur >= p.max; }
    return ctx.account?.progress ? !!ctx.account.progress[id]?.done : true; // unknown: don't hold the step back
  };
  const collect: PlanItem[] = [];
  ordered.forEach(id => {
    const def = ctx.defs[id];
    const p = achProgress(ctx, id, goal.only?.[id]);
    const done = owned || p.cur >= p.max;
    const lockedBy = done ? [] : (def?.prerequisites || []).filter(pre => !isDone(pre)).map(pre => ctx.defs[pre]?.name || `achievement ${pre}`);
    collect.push({
      key: `a:${id}`, title: def?.name || `Achievement ${id}`, detail: sectionOf.get(id),
      done, progress: { cur: owned ? p.max : p.cur, max: p.max }, view: 'achievements',
      ...(lockedBy.length && { lockedBy }),
    });
    // A step the collection rewards comes straight after it
    rewards.filter(s => def && REWARD.exec(s[2])?.[1] === def.name).forEach(s => collect.push(stepItem(s)));
  });
  rewards.filter(s => !collect.some(c => c.key === `s:${s[0]}`)).forEach(s => collect.push(stepItem(s)));

  // ----- what only moves with resets: start it on day one -----
  const early: PlanItem[] = [];
  if (!owned) {
    (goal.timeGates || []).forEach((g, i) => early.push({ key: `g:${i}`, title: g.text, done: false, ongoing: true }));
    const daily = (extras.daily || []).filter(d => d.left > 0);
    if (daily.length) {
      early.push({
        key: 'daily', ongoing: true, done: false, view: 'recipe',
        title: 'Make your daily crafts every day',
        detail: daily.map(d => `${d.name}: ${d.left} more${d.madeToday ? ' (today\'s made)' : ''}`).join(' · '),
      });
    }
  }

  const unlocks: PlanItem[] = (goal.unlocks || []).map((u, i) => ({
    key: `u:${i}`, title: unlockTitle(u), detail: u.kind === 'craft' ? u.why : undefined, done: unlockDone(ctx, goal, u).done, view: 'unlocks' as const,
  }));

  const make: PlanItem[] = [];
  if (extras.materials && !owned) {
    make.push({ key: 'materials', title: 'Gather the shopping list', detail: extras.materials.summary, done: extras.materials.left === 0, view: 'recipe' });
  }
  making.forEach(s => make.push(stepItem(s)));

  const phases: PlanPhase[] = ([
    { id: 'start', title: 'Get started', hint: 'Unlocks the rest', items: lead.map(stepItem) },
    { id: 'early', title: 'Start early', hint: 'These only move with daily or weekly resets, so begin them now and keep at them', items: early },
    { id: 'collect', title: 'Collections', hint: 'In the order their prerequisites allow', items: collect },
    { id: 'unlock', title: 'Unlocks', hint: 'Masteries, crafting and other unlocks the goal needs', items: unlocks },
    { id: 'make', title: 'Make it', hint: 'Gather, then craft from the first gift to the final forge', items: make },
  ] satisfies PlanPhase[]).filter(p => p.items.length);

  const tickable = phases.flatMap(p => p.items).filter(i => !i.ongoing);
  const next = tickable.find(i => !i.done && !i.lockedBy) || tickable.find(i => !i.done) || null;
  return { phases, next, done: tickable.filter(i => i.done).length, total: tickable.length };
}
