import type { AchievementProgress } from '@/domain/model';
import { achievementScore } from '@/domain/points';
import type { Catalogs } from './catalogs';
import type { Gw2Api } from './ports';

/**
 * The account's achievement score, worked out from its progress on every achievement plus the
 * legacy daily and monthly points. Needs the key's "progression" permission; null without it.
 */
export async function loadAchievementScore(api: Gw2Api, catalogs: Catalogs, key: string): Promise<number | null> {
  const [progress, account, table] = await Promise.all([
    api.getWithKey<(AchievementProgress & { repeated?: number })[]>('/account/achievements', key).catch(() => null),
    api.getWithKey<{ daily_ap?: number; monthly_ap?: number }>('/account', key).catch(() => null),
    catalogs.pointsTable(),
  ]);
  if (!progress) return null;
  return achievementScore(progress, table, account?.daily_ap, account?.monthly_ap);
}
