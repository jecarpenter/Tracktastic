import REWARDS from '@/content/rewardIndex.json';
import type { Gw2Api } from './ports';

const rewards = REWARDS as Record<string, number[]>;

/**
 * For items no recipe or vendor makes, the achievements that reward them (Glimpse is the reward for
 * one of Vision's collections), by name. Items no achievement rewards are left out.
 */
export async function achievementSources(api: Gw2Api, itemIds: number[]): Promise<Record<number, string[]>> {
  const rewarded = itemIds.filter(id => rewards[id]);
  const achIds = [...new Set(rewarded.flatMap(id => rewards[id]))];
  if (!achIds.length) return {};
  const list = await api.getMany<{ id: number; name: string }>('/achievements', achIds);
  const names = Object.fromEntries(list.map(a => [a.id, a.name]));
  return Object.fromEntries(rewarded.map(id => [id, rewards[id].map(a => names[a]).filter(Boolean)]));
}
