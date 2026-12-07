import { describe, expect, it } from 'vitest';
import { bagLayout, type RawCharacter } from './account';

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
