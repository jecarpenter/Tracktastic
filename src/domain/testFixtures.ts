import type { AccountSnapshot, AchievementDef, Defs, Goal, ProgressContext } from './model';

// Small builders for the domain tests. Plain data in, so the rules can be tested without the API.

export function account(over: Partial<AccountSnapshot> = {}): AccountSnapshot {
  return {
    name: 'Test.1234', missing: [], syncedAt: new Date(0),
    progress: {}, wallet: {}, owned: {}, stacks: [], bags: {}, equipped: [], armory: new Set(), mounts: new Set(), recipes: new Set(),
    specs: {}, access: new Set(), characters: [], wardrobe: {}, masteries: {}, masteryPoints: {},
    ...over,
  };
}

export function ctx(over: Partial<ProgressContext> = {}): ProgressContext {
  return { defs: {}, account: null, manual: {}, ...over };
}

export function ach(id: number, over: Partial<AchievementDef> = {}): AchievementDef {
  return { id, name: `Achievement ${id}`, ...over };
}

export const defsOf = (...list: AchievementDef[]): Defs => Object.fromEntries(list.map(d => [d.id, d]));

export function goal(over: Partial<Goal> = {}): Goal {
  return { id: 'g', name: 'Goal', sections: [], ...over };
}
