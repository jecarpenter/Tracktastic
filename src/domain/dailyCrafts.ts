import type { AccountSnapshot } from './model';
import type { ShoppingList } from './recipes';
import { nextDailyReset } from './resets';

// Some materials can only be made once a day per account (Lump of Mithrillium, Spool of Silk
// Weaving Thread…), so a plan that needs 20 of one takes at least 20 days unless they're bought.

export interface DailyCraft {
  id: number;
  /** How many the plan still makes or earns: one a day. */
  left: number;
  /** Today's is already made; null when the account doesn't say. */
  madeToday: boolean | null;
}

/** Whether the account says this daily craft is done since the last reset. */
export function madeToday(account: Pick<AccountSnapshot, 'dailyCrafted' | 'syncedAt'> | null | undefined, code: string, now = new Date()): boolean | null {
  if (!account?.dailyCrafted) return null;
  // A sync from before the last reset (say a copy kept from yesterday) knows nothing about today
  if (nextDailyReset(new Date(account.syncedAt)) <= now) return false;
  return account.dailyCrafted.has(code);
}

/**
 * The once-a-day items a shopping list still needs, most first. `gated` maps their item ids to
 * the ids /v2/account/dailycrafting reports.
 */
export function dailyCrafts(
  list: ShoppingList, gated: Record<number, string>,
  account?: Pick<AccountSnapshot, 'dailyCrafted' | 'syncedAt'> | null, now = new Date(),
): DailyCraft[] {
  const left = new Map<number, number>();
  const add = (id: number, n: number) => { if (gated[id] && n > 0) left.set(id, (left.get(id) || 0) + n); };
  list.crafts.forEach(c => add(c.id, c.runs * c.option[1]));
  list.earn.forEach(l => add(l.id, l.qty));
  return [...left].map(([id, n]) => ({ id, left: Math.ceil(n), madeToday: madeToday(account, gated[id], now) }))
    .sort((a, b) => b.left - a.left);
}

/** The fewest days the daily crafts need, made in parallel: the largest count left. */
export const dailyCraftDays = (crafts: DailyCraft[]) => crafts.reduce((most, c) => Math.max(most, c.left), 0);
