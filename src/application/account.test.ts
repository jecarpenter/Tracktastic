import { describe, expect, it } from 'vitest';
import { bagLayout, characterSummary, slottedEliteSpecs, type RawCharacter } from './account';
import type { Gw2Api } from './ports';

const char = (name: string, bags: RawCharacter['bags']): RawCharacter => ({ name, profession: 'Warrior', level: 80, bags });

describe('bagLayout', () => {
  it('keeps each bag in slot order, with empty slots as null', () => {
    const out = bagLayout([char('Hero', [
      { id: 900, size: 4, inventory: [{ id: 1, count: 5 }, null, { id: 2, count: 1, binding: 'Account' }, null] },
      null, // an empty bag slot on the character
      { id: 901, size: 2, inventory: [null, { id: 3, count: 250 }] },
    ])], null, null);
    expect(out.Hero).toEqual([
      { label: 'Bag 1', itemId: 900, slots: [{ id: 1, count: 5, binding: '' }, null, { id: 2, count: 1, binding: 'Account' }, null] },
      { label: 'Bag 3', itemId: 901, slots: [null, { id: 3, count: 250, binding: '' }] },
    ]);
  });

  it('pads a bag the API returns short to its size', () => {
    expect(bagLayout([char('Hero', [{ id: 900, size: 3, inventory: [{ id: 1, count: 1 }] }])], null, null).Hero[0].slots)
      .toEqual([{ id: 1, count: 1, binding: '' }, null, null]);
  });

  it('splits the bank into 30-slot tabs and adds the shared slots', () => {
    const bank = Array.from({ length: 60 }, (_, i) => (i === 31 ? { id: 7, count: 2 } : null));
    const out = bagLayout([char('Empty', [])], bank, [{ id: 8, count: 1 }]);
    expect(out.Empty).toBeUndefined();
    expect(out.Bank.map(b => [b.label, b.slots.length])).toEqual([['Bank tab 1', 30], ['Bank tab 2', 30]]);
    expect(out.Bank[1].slots[1]).toEqual({ id: 7, count: 2, binding: '' });
    expect(out['Shared slots'][0].slots).toEqual([{ id: 8, count: 1, binding: '' }]);
  });
});

describe('characterSummary', () => {
  const base: RawCharacter = { name: 'Lumi', profession: 'Guardian', level: 80, race: 'Sylvari', age: 7200, deaths: 3 };

  it('keeps the active build and only the gear worn now', () => {
    const c = characterSummary({
      ...base,
      active_build_tab: 2,
      build_tabs: [
        { tab: 1, build: { name: 'Open world', specializations: [{ id: 16 }, { id: 42 }, { id: 62 }] } },
        { tab: 2, is_active: true, build: { name: 'Raids', specializations: [{ id: 16 }, null, { id: 65 }] } },
      ],
      equipment: [
        { id: 1, slot: 'Helm', location: 'Equipped', upgrades: [24836], stats: { id: 161 } },
        { id: 2, slot: 'Helm', location: 'Armory', tabs: [1] },
        { id: 3, slot: 'Coat', location: 'EquippedFromLegendaryArmory' },
        { id: 4, slot: 'Boots', location: 'LegendaryArmory' },
      ],
    });
    expect(c.build).toEqual({ name: 'Raids', specs: [16, 65] });
    expect(c.gear).toEqual([{ slot: 'Helm', id: 1, upgrades: [24836], statsId: 161 }, { slot: 'Coat', id: 3 }]);
    expect(c).toMatchObject({ race: 'Sylvari', age: 7200, deaths: 3, crafting: [] });
  });

  it("leaves the build and gear out when the key doesn't allow them", () => {
    expect(characterSummary(base)).toMatchObject({ build: null, gear: null });
  });
});

describe('slottedEliteSpecs', () => {
  it('counts an elite spec slotted in any build template as trained', async () => {
    const api = {
      getMany: async (path: string) => (path === '/specializations'
        ? [{ id: 40, name: 'Evoker', profession: 'Elementalist', elite: true }, { id: 17, name: 'Fire', profession: 'Elementalist', elite: false }] : []),
      get: async () => [{ id: 'Elementalist', training: [{ id: 519, name: 'Evoker', category: 'EliteSpecializations' }, { id: 1, name: 'Fire', category: 'Specializations' }] }],
    } as unknown as Gw2Api;
    const bran: RawCharacter = { name: 'Bran', profession: 'Elementalist', level: 80, build_tabs: [
      { tab: 1, build: { specializations: [{ id: 17 }, null] } },
      { tab: 2, build: { specializations: [{ id: 17 }, { id: 40 }] } },
    ] };
    expect(await slottedEliteSpecs(api, [bran, { name: 'Alt', profession: 'Elementalist', level: 2 }])).toEqual({ 519: ['Bran'] });
  });
});
