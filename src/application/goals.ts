import type { BitNames, Defs, Goal, RewardIndex, TrackedEntry } from '@/domain/model';
import { goalAchievementIds, resolveGoal } from '@/domain/goals';
import { withDependencies } from '@/domain/dependencies';
import { FEATURED_BY_ID, FEATURED_GOALS } from '@/content/featured';
import REWARDS from '@/content/rewardIndex.json';

const rewards = REWARDS as RewardIndex;

export { FEATURED_GOALS };

/**
 * The player's stored goals as full goals, each carrying the achievements it depends on but
 * doesn't list. Loading those definitions can reveal further dependencies, so callers re-run this
 * as definitions arrive and it settles over a few loads.
 */
export function trackedGoals(entries: TrackedEntry[], defs: Defs, bitNames: BitNames): Goal[] {
  return entries
    .map(e => resolveGoal(e, FEATURED_BY_ID))
    .filter((g): g is Goal => !!g)
    .map(g => withDependencies(g, defs, bitNames, rewards));
}

/** Every achievement whose definition the goals need, sorted. */
export function neededAchievementIds(goals: Goal[]): number[] {
  return [...new Set(goals.flatMap(g => [...goalAchievementIds(g), ...(g.lookupIds || [])]))].sort((a, b) => a - b);
}

/** Achievements that reward an item, other than the one asking for it. */
export const rewardSources = (itemId: number, except: number) => (rewards[itemId] || []).filter(a => a !== except);
