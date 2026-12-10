import { describe, expect, it } from 'vitest';
import { gearItems, type GearIndex } from './gearIndex';

const index: GearIndex = {
  stats: {}, runes: [], sigils: [], legendary: {},
  pick: { Ring: { Ascended: { Celestial: 1 }, Exotic: { Celestial: 9 } } },
  choices: { Ring: { Celestial: [2, 1, 3] } },
};

describe('gearItems', () => {
  it('puts the usual pick first, then the other ascended items', () => {
    expect(gearItems(index, 'Ring', 'Ascended', 'Celestial')).toEqual([1, 2, 3]);
  });
  it('offers only the usual pick for exotics and slots without a list', () => {
    expect(gearItems(index, 'Ring', 'Exotic', 'Celestial')).toEqual([9]);
    expect(gearItems(index, 'Amulet', 'Ascended', 'Celestial')).toEqual([]);
  });
});
