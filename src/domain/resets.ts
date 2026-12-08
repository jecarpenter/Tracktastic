// Daily and weekly content: when it resets and what the Today page shows of it.

/** Daily content (Wizard's Vault dailies, world bosses, Hero's Choice chests…) resets at 00:00 UTC. */
export function nextDailyReset(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
}

/** Weekly content (Wizard's Vault weeklies, raids) resets on Monday at 07:30 UTC. */
export function nextWeeklyReset(now: Date): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 7, 30));
  d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7));
  if (d <= now) d.setUTCDate(d.getUTCDate() + 7);
  return d;
}

/** "3d 4h", "5h 12m" or "7m" until a moment. */
export function countdown(ms: number): string {
  const min = Math.max(0, Math.ceil(ms / 60000));
  const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
}

/** A least-time estimate in words: "8 hours", "3 days and 8 hours", "16 days", "about 7 weeks". */
export function howLong(days: number): string {
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  if (days < 1) return plural(Math.max(1, Math.round(days * 24)), 'hour');
  if (days >= 28) return `about ${plural(Math.round(days / 7), 'week')}`;
  const whole = Math.floor(days), hours = Math.round((days - whole) * 24);
  return hours ? `${plural(whole, 'day')} and ${plural(hours, 'hour')}` : plural(whole, 'day');
}

const SMALL = new Set(['of', 'the', 'and', 'in']);
/** "tequatl_the_sunless" → "Tequatl the Sunless", "inquest_golem_mark_ii" → "Inquest Golem Mark II". */
export function humanize(id: string): string {
  return id.split('_').filter(Boolean).map((w, i) => (
    /^[ivx]+$/.test(w) && w.length <= 3 ? w.toUpperCase()
      : i > 0 && SMALL.has(w) ? w
        : w[0].toUpperCase() + w.slice(1)
  )).join(' ');
}

// ----- what the Today page shows -----

export interface VaultObjective {
  id: number;
  title: string;
  /** PvE, PvP or WvW. */
  track: string;
  acclaim: number;
  current: number;
  complete: number;
  claimed: boolean;
}

/** One Wizard's Vault set: its objectives and, for dailies and weeklies, the chest for finishing enough of them. */
export interface VaultSet {
  objectives: VaultObjective[];
  meta: { current: number; complete: number; claimed: boolean } | null;
}

export interface ChecklistEntry { id: string; name: string; done: boolean }
/** A titled group of entries, such as a dungeon and its paths. */
export interface ChecklistGroup { id: string; name: string; entries: ChecklistEntry[] }

/** Sections the key can't see are null. */
export interface TodayData {
  vaultDaily: VaultSet | null;
  vaultWeekly: VaultSet | null;
  vaultSpecial: VaultSet | null;
  worldBosses: ChecklistEntry[] | null;
  heroChests: ChecklistEntry[] | null;
  dailyCrafting: ChecklistEntry[] | null;
  dungeons: ChecklistGroup[] | null;
  raids: ChecklistGroup[] | null;
}

export const objectiveDone = (o: VaultObjective) => o.current >= o.complete;

/** A checklist from every id that exists and the ids the account has done. */
export function checklist(all: string[], done: string[], name: (id: string) => string = humanize): ChecklistEntry[] {
  const finished = new Set(done);
  return all.map(id => ({ id, name: name(id), done: finished.has(id) }));
}

export const countDone = (entries: ChecklistEntry[]) => entries.filter(e => e.done).length;
