import { describe, expect, it } from 'vitest';
import { loadToday } from './today';
import type { Gw2Api } from './ports';

// Shapes as the GW2 API returns them, trimmed
const PUBLIC: Record<string, unknown> = {
  '/worldbosses?ids=all': [{ id: 'tequatl_the_sunless' }, { id: 'the_shatterer' }],
  '/mapchests?ids=all': [{ id: 'dragons_end_heros_choice_chest' }],
  '/dailycrafting?ids=all': [{ id: 'lump_of_mithrilium' }],
  '/dungeons?ids=all': [{ id: 'ascalonian_catacombs', paths: [{ id: 'ac_story' }, { id: 'hodgins' }] }],
  '/raids?ids=all': [{ id: 'forsaken_thicket', wings: [{ id: 'spirit_vale', events: [{ id: 'vale_guardian' }, { id: 'gorseval' }] }] }],
};
const objective = { id: 7, title: 'Complete 5 events', track: 'PvE', acclaim: 10, progress_current: 5, progress_complete: 5, claimed: false };
const MINE: Record<string, unknown> = {
  '/account/wizardsvault/daily': { meta_progress_current: 2, meta_progress_complete: 3, meta_reward_claimed: false, objectives: [objective] },
  '/account/wizardsvault/weekly': { meta_progress_current: 0, meta_progress_complete: 4, objectives: [] },
  '/account/wizardsvault/special': { objectives: [] },
  '/account/worldbosses': ['the_shatterer'],
  '/account/mapchests': [],
  '/account/dailycrafting': ['lump_of_mithrilium'],
  '/account/dungeons': ['hodgins'],
  '/account/raids': ['vale_guardian'],
};

const fakeApi = (mine: Record<string, unknown>) => ({
  get: async (path: string) => PUBLIC[path],
  getWithKey: async (path: string) => {
    if (!(path in mine)) throw new Error('requires scope progression');
    return mine[path];
  },
}) as unknown as Gw2Api;

describe('loadToday', () => {
  it('turns the account endpoints into checklists', async () => {
    const today = await loadToday(fakeApi(MINE), 'key');
    expect(today.vaultDaily).toEqual({
      meta: { current: 2, complete: 3, claimed: false },
      objectives: [{ id: 7, title: 'Complete 5 events', track: 'PvE', acclaim: 10, current: 5, complete: 5, claimed: false }],
    });
    expect(today.vaultSpecial?.meta).toBeNull();
    expect(today.worldBosses).toEqual([
      { id: 'tequatl_the_sunless', name: 'Tequatl the Sunless', done: false },
      { id: 'the_shatterer', name: 'The Shatterer', done: true },
    ]);
    expect(today.heroChests).toEqual([{ id: 'dragons_end_heros_choice_chest', name: "Dragon's End", done: false }]);
    expect(today.dungeons?.[0]).toEqual({
      id: 'ascalonian_catacombs', name: 'Ascalonian Catacombs',
      entries: [{ id: 'ac_story', name: 'Story', done: false }, { id: 'hodgins', name: 'Hodgins', done: true }],
    });
    expect(today.raids?.[0].entries.map(e => e.done)).toEqual([true, false]);
  });

  it('leaves out what the key cannot see', async () => {
    const today = await loadToday(fakeApi({}), 'key');
    expect(Object.values(today).every(v => v == null)).toBe(true);
  });
});
