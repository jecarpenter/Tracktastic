import { describe, expect, it } from 'vitest';
import { dailyCraftDays, dailyCrafts, madeToday } from './dailyCrafts';
import type { RecipeOption, ShoppingList } from './recipes';

const craft = (id: number, runs: number): ShoppingList['crafts'][number] =>
  ({ id, runs, option: ['craft', 1, [], 1, [], 400] as unknown as RecipeOption });
const list = (crafts: ShoppingList['crafts'], earn: ShoppingList['earn'] = []) =>
  ({ buy: [], currencies: [], earn, used: [], crafts, total: 0 }) as unknown as ShoppingList;
const GATED = { 1: 'lump', 2: 'spool', 3: 'quartz' };
const noon = new Date('2026-12-08T12:00:00Z');

describe('dailyCrafts', () => {
  it('counts what the plan still makes or earns of each once-a-day item, most first', () => {
    const l = list([craft(1, 4), craft(2, 9), craft(99, 50)], [{ kind: 'i', id: 3, qty: 6, cost: 0 }]);
    expect(dailyCrafts(l, GATED).map(c => [c.id, c.left])).toEqual([[2, 9], [3, 6], [1, 4]]);
    expect(dailyCraftDays(dailyCrafts(l, GATED))).toBe(9);
  });

  it('says whether today\'s is made, from a sync since the last reset', () => {
    const today = { dailyCrafted: new Set(['lump']), syncedAt: new Date('2026-12-08T09:00:00Z') };
    expect(madeToday(today, 'lump', noon)).toBe(true);
    expect(madeToday(today, 'spool', noon)).toBe(false);
    // Synced yesterday: today's crafts haven't been seen yet
    expect(madeToday({ ...today, syncedAt: new Date('2026-12-07T23:00:00Z') }, 'lump', noon)).toBe(false);
    expect(madeToday(null, 'lump', noon)).toBeNull();
  });
});
