import { describe, expect, it } from 'vitest';
import { analyzeInventory, coins, goalNeeds, type InventoryInfo } from './inventory';
import type { Item } from './model';
import { account, ach, ctx, defsOf, goal } from './testFixtures';

const item = (id: number, over: Partial<Item> = {}): Item => ({ id, name: `Item ${id}`, type: 'Trophy', rarity: 'Fine', ...over });

function info(items: Item[], over: Partial<InventoryInfo> = {}): InventoryInfo {
  return {
    items: Object.fromEntries(items.map(i => [i.id, i])),
    prices: {}, uses: { items: {}, skins: {} }, achievements: {}, unlocks: {},
    skins: new Set(), storable: new Set(), progress: {},
    ...over,
  };
}

const bagOf = (...ids: number[]) => account({ stacks: ids.map(id => ({ id, count: 1, where: 'Hero', binding: '' })) });

describe('coins', () => {
  it('formats copper as gold, silver and copper', () => {
    expect(coins(0)).toBe('0c');
    expect(coins(12345)).toBe('1g 23s 45c');
    expect(coins(10000)).toBe('1g');
    expect(coins(354025967)).toBe('35,402g 59s 67c');
  });
});

describe('goalNeeds', () => {
  it('lists materials, unfinished steps and collection items', () => {
    const g = goal({
      id: 'leg', name: 'Leg',
      materials: [['Ecto', 'item', 100, 250]],
      steps: [['gift', 'Gift', '', 200]],
      sections: [{ title: 'S', achievements: [1] }],
    });
    const c = ctx({ defs: defsOf(ach(1, { name: 'Col', bits: [{ type: 'Item', id: 300 }] })) });
    const needs = goalNeeds([g], c);
    expect(needs[100]).toEqual([{ goal: 'Leg', text: '250 for crafting', need: 250 }]);
    expect(needs[200][0].text).toBe('step "Gift"');
    expect(needs[300][0].text).toBe('collection step in Col');
  });

  it('drops steps that are already done', () => {
    const g = goal({ id: 'leg', steps: [['gift', 'Gift', '', 200]] });
    expect(goalNeeds([g], ctx({ manual: { 's:leg:gift': true } }))[200]).toBeUndefined();
  });
});

describe('analyzeInventory', () => {
  it('keeps what a goal needs, ahead of anything else', () => {
    const rows = analyzeInventory(bagOf(1), info([item(1, { rarity: 'Junk', vendor_value: 5 })]), { 1: [{ goal: 'Leg', text: 'the goal itself', need: 1 }] });
    expect(rows[0].verdict).toBe('goal');
    expect(rows[0].reasons[0]).toBe('Leg needs it: the goal itself.');
  });

  it('keeps items an unfinished collection asks for', () => {
    const i = info([item(1)], {
      uses: { items: { 1: [9] }, skins: {} },
      achievements: { 9: ach(9, { name: 'Col', bits: [{ type: 'Item', id: 1 }] }) },
    });
    expect(analyzeInventory(bagOf(1), i, {})[0].verdict).toBe('collection');
    // Once that step is done the item is free to go
    const done = { ...i, progress: { 9: { id: 9, bits: [0] } } };
    expect(analyzeInventory(bagOf(1), done, {})[0].verdict).not.toBe('collection');
  });

  it('says to unlock a skin the wardrobe lacks, and lets it go once unlocked', () => {
    const sword = item(1, { type: 'Weapon', rarity: 'Exotic', default_skin: 77 });
    expect(analyzeInventory(bagOf(1), info([sword], { skins: new Set() }), {})[0].verdict).toBe('unlock');
    const row = analyzeInventory(bagOf(1), info([sword], { skins: new Set([77]), prices: { 1: { buy: 100, sell: 120 } } }), {})[0];
    expect(row.verdict).toBe('sell');
    expect(row.reasons).toContain('You already have its skin.');
  });

  it('sends junk to a merchant and crafting materials to storage', () => {
    const rows = analyzeInventory(bagOf(1, 2), info([
      item(1, { rarity: 'Junk', vendor_value: 10 }),
      item(2, { type: 'CraftingMaterial' }),
    ], { storable: new Set([2]) }), {});
    expect(rows.find(r => r.id === 1)?.verdict).toBe('vendor');
    expect(rows.find(r => r.id === 2)?.verdict).toBe('deposit');
  });

  it('sells the spares once material storage is full', () => {
    const full = (id: number) => ({ id, count: 250, where: 'Material storage', binding: '' });
    const acc = account({ stacks: [full(2), full(3), full(4), { id: 2, count: 20, where: 'Hero', binding: '' }] });
    const mats = [2, 3, 4].map(id => item(id, { type: 'CraftingMaterial' }));
    const rows = analyzeInventory(acc, info(mats, { storable: new Set([2, 3, 4]), prices: { 2: { buy: 50, sell: 60 } } }), {});
    const row = rows.find(r => r.id === 2)!;
    expect(row.verdict).toBe('sell');
    expect(row.value).toBe(50 * 20);
  });

  it('asks to check first when nothing needs an item and it cannot be sold', () => {
    const rows = analyzeInventory(bagOf(1), info([item(1, { flags: ['AccountBound', 'NoSell'] })]), {});
    expect(rows[0].verdict).toBe('check');
  });

  it('merges stacks of the same item from different places', () => {
    const acc = account({ stacks: [{ id: 1, count: 2, where: 'Hero', binding: '' }, { id: 1, count: 3, where: 'Bank', binding: '' }] });
    const row = analyzeInventory(acc, info([item(1)]), {})[0];
    expect(row.count).toBe(5);
    expect(row.where).toEqual({ Hero: 2, Bank: 3 });
  });
});
