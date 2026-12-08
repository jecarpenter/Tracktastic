import { checklist, humanize, type ChecklistGroup, type TodayData, type VaultSet } from '@/domain/resets';
import { dungeonPathName, heroChestName } from '@/content/today';
import type { Gw2Api } from './ports';

// Raw API shapes, only the fields read below
interface RawObjective {
  id: number; title: string; track: string; acclaim: number;
  progress_current: number; progress_complete: number; claimed: boolean;
}
interface RawVault {
  meta_progress_current?: number; meta_progress_complete?: number; meta_reward_claimed?: boolean;
  objectives?: RawObjective[];
}
type Ids = { id: string }[];
interface RawDungeon { id: string; paths: { id: string }[] }
interface RawRaid { id: string; wings: { id: string; events: { id: string }[] }[] }

function vaultSet(raw: RawVault | null): VaultSet | null {
  if (!raw) return null;
  return {
    objectives: (raw.objectives || []).map(o => ({
      id: o.id, title: o.title, track: o.track, acclaim: o.acclaim,
      current: o.progress_current, complete: o.progress_complete, claimed: o.claimed,
    })),
    meta: raw.meta_progress_complete
      ? { current: raw.meta_progress_current || 0, complete: raw.meta_progress_complete, claimed: !!raw.meta_reward_claimed }
      : null,
  };
}

/**
 * The account's progress on daily and weekly content. Everything here needs the key's
 * "progression" permission; a section the key can't read comes back as null.
 */
export async function loadToday(api: Gw2Api, key: string): Promise<TodayData> {
  const mine = <T,>(path: string) => api.getWithKey<T>(path, key).catch(() => null);
  const all = <T,>(path: string) => api.get<T>(`${path}?ids=all`).catch(() => null);

  const [daily, weekly, special, bosses, chests, crafting, dungeonsDone, raidsDone,
    allBosses, allChests, allCrafting, dungeons, raids] = await Promise.all([
    mine<RawVault>('/account/wizardsvault/daily'),
    mine<RawVault>('/account/wizardsvault/weekly'),
    mine<RawVault>('/account/wizardsvault/special'),
    mine<string[]>('/account/worldbosses'),
    mine<string[]>('/account/mapchests'),
    mine<string[]>('/account/dailycrafting'),
    mine<string[]>('/account/dungeons'),
    mine<string[]>('/account/raids'),
    all<Ids>('/worldbosses'),
    all<Ids>('/mapchests'),
    all<Ids>('/dailycrafting'),
    all<RawDungeon[]>('/dungeons'),
    all<RawRaid[]>('/raids'),
  ]);

  const list = (every: Ids | null, done: string[] | null, name?: (id: string) => string) =>
    every && done ? checklist(every.map(x => x.id), done, name) : null;

  return {
    vaultDaily: vaultSet(daily),
    vaultWeekly: vaultSet(weekly),
    vaultSpecial: vaultSet(special),
    worldBosses: list(allBosses, bosses),
    heroChests: list(allChests, chests, heroChestName),
    dailyCrafting: list(allCrafting, crafting),
    dungeons: dungeons && dungeonsDone ? dungeons.map((d): ChecklistGroup => ({
      id: d.id, name: humanize(d.id), entries: checklist(d.paths.map(p => p.id), dungeonsDone, dungeonPathName),
    })) : null,
    raids: raids && raidsDone ? raids.flatMap(r => r.wings.map((w): ChecklistGroup => ({
      id: w.id, name: humanize(w.id), entries: checklist(w.events.map(e => e.id), raidsDone),
    }))) : null,
  };
}
