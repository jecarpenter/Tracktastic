import type { AchievementProgress, MasteryPoints } from './model';

// Achievement points. The API has no account total, so it's added up from each achievement's tiers.

/** What one achievement is worth: its tiers as [count, points], and for repeatable ones the most it can give. */
export interface PointValue { tiers: [count: number, points: number][]; repeatable?: boolean; cap?: number }
export type PointsTable = Record<number, PointValue>;

/** Points earned on one achievement. Repeatable ones count every full run plus the current one, up to their cap. */
export function pointsFor(p: AchievementProgress & { repeated?: number }, v: PointValue | undefined): number {
  if (!v) return 0;
  const all = v.tiers.reduce((n, [, pts]) => n + pts, 0);
  const current = p.done && !v.repeatable ? all : v.tiers.filter(([count]) => (p.current ?? 0) >= count).reduce((n, [, pts]) => n + pts, 0);
  if (!v.repeatable) return current;
  const earned = (p.repeated || 0) * all + current;
  return v.cap != null && v.cap >= 0 ? Math.min(earned, v.cap) : earned;
}

/** The account's achievement score: every achievement's points plus the legacy daily and monthly points. */
export function achievementScore(progress: (AchievementProgress & { repeated?: number })[], table: PointsTable, dailyAp = 0, monthlyAp = 0): number {
  return progress.reduce((n, p) => n + pointsFor(p, table[p.id]), 0) + dailyAp + monthlyAp;
}

/** Mastery points spent across every region, which is the total the game shows. */
export const masteryTotal = (points: Record<string, MasteryPoints>) => Object.values(points).reduce((n, r) => n + r.spent, 0);
