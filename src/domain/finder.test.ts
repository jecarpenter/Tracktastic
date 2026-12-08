import { describe, expect, it } from 'vitest';
import type { AccountSnapshot, Item } from './model';
import { findItems, itemLocations, slotName } from './finder';

const item = (id: number, name: string): Item => ({ id, name, type: 'Trophy', rarity: 'Rare' });
const items = { 1: item(1, 'Mystic Coin'), 2: item(2, 'Mystic Clover'), 3: item(3, 'Aurora'), 4: item(4, 'Glob of Ectoplasm') };

const account = {
  bags: {
    Changus: [{ label: 'Bag 1', slots: [{ id: 1, count: 5, binding: '' }, null, { id: 1, count: 2, binding: '' }] }],
    Bank: [{ label: 'Bank tab 1', slots: [] }, { label: 'Bank tab 2', slots: [{ id: 2, count: 10, binding: '' }] }],
    'Shared slots': [{ label: 'Shared slots', slots: [{ id: 1, count: 1, binding: '' }] }],
  },
  stacks: [{ id: 4, count: 250, where: 'Material storage', binding: '' }, { id: 1, count: 5, where: 'Changus', binding: '' }],
  equipped: [{ id: 3, character: 'Changus', slot: 'Accessory1' }, { id: 3, character: 'Alt', slot: 'Accessory2', inTemplate: true }],
  armory: new Set([3]),
} as unknown as AccountSnapshot;

describe('itemLocations', () => {
  const locs = itemLocations(account);

  it('adds up stacks in the same bag and keeps places apart', () => {
    expect(locs.get(1)).toEqual([
      { place: 'Changus', detail: 'Bag 1', count: 7 },
      { place: 'Shared slots', detail: '', count: 1 },
    ]);
    expect(locs.get(2)).toEqual([{ place: 'Bank', detail: 'Bank tab 2', count: 10 }]);
    expect(locs.get(4)).toEqual([{ place: 'Material storage', detail: '', count: 250 }]);
  });

  it('includes worn gear, templates and the Legendary Armory', () => {
    expect(locs.get(3)).toEqual([
      { place: 'Changus', detail: 'Equipped · Accessory 1', count: 1, equipped: true },
      { place: 'Alt', detail: 'Equipment template · Accessory 2', count: 1, equipped: true },
      { place: 'Legendary Armory', detail: '', count: 1 },
    ]);
  });
});

describe('findItems', () => {
  const locs = itemLocations(account);

  it('matches every word, names starting with the query first', () => {
    expect(findItems(locs, items, 'mystic').map(f => f.item?.name)).toEqual(['Mystic Clover', 'Mystic Coin']);
    expect(findItems(locs, items, 'coin myst').map(f => f.id)).toEqual([1]);
    expect(findItems(locs, items, 'ecto')[0].total).toBe(250);
  });

  it('narrows to one place, or lists everything there with no query', () => {
    expect(findItems(locs, items, 'mystic', 'Bank').map(f => f.id)).toEqual([2]);
    const onChangus = findItems(locs, items, '', 'Changus');
    expect(onChangus.map(f => [f.item?.name, f.total])).toEqual([['Aurora', 1], ['Mystic Coin', 7]]);
  });

  it('finds nothing without a query or a place', () => {
    expect(findItems(locs, items, '  ')).toEqual([]);
  });
});

describe('slotName', () => {
  it('reads like the game', () => {
    expect(slotName('WeaponA1')).toBe('Weapon set 1, main hand');
    expect(slotName('Ring2')).toBe('Ring 2');
    expect(slotName('PowerCore')).toBe('Power core');
    expect(slotName('Backpack')).toBe('Back');
  });
});
