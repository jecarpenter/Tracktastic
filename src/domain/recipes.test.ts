import { describe, expect, it } from 'vitest';
import { planItem, planItems, recipeIds, shoppingList, type RecipeBook } from './recipes';

// 1 Sword = 2 Blade + 1 Gift (forge). Blade = 3 Ingot (craft, makes 1) or vendor for 50 karma.
// Ingot = 2 Ore (craft, makes 2). Gift is earned. Ore and Ingot trade on the TP.
const SWORD = 1, BLADE = 2, INGOT = 3, ORE = 4, GIFT = 5, KARMA = 2;
const book: RecipeBook = {
  items: { 1: 'Sword', 2: 'Blade', 3: 'Ingot', 4: 'Ore', 5: 'Gift' },
  currencies: { 1: 'Coin', 2: 'Karma' },
  recipes: {
    [SWORD]: [['forge', 1, [['i', BLADE, 2], ['i', GIFT, 1]]]],
    [BLADE]: [['craft', 1, [['i', INGOT, 3]], 10, ['Weaponsmith'], 400], ['vendor', 1, [['c', KARMA, 50]], 'Hobbs']],
    [INGOT]: [['craft', 2, [['i', ORE, 2], ['c', 1, 8]], 11, ['Weaponsmith'], 0]],
  },
};
const price = (sell: number) => ({ buy: sell, sell });

describe('planItem', () => {
  it('crafts when that is cheaper than buying, and rounds recipe runs up', () => {
    // Ingot: buy 100, craft = (2 ore × 30 + 8 coin) / 2 = 34 each
    const plan = planItem(book, INGOT, 3, { prices: { [INGOT]: price(100), [ORE]: price(30) }, mode: 'instant' });
    expect(plan.choice).toBe(0);
    expect(plan.runs).toBe(2);
    expect(plan.children.map(c => [c.id, c.need])).toEqual([[ORE, 4], [1, 16]]);
    expect(plan.cost).toBe(4 * 30 + 16);
  });

  it('for a tradable item, only weighs ways that cost nothing but gold', () => {
    const plan = planItem(book, BLADE, 1, { prices: { [BLADE]: price(100), [INGOT]: price(10) }, mode: 'instant' });
    expect(plan.choice).toBe(0); // crafting for 30 copper; 50 karma has no gold price to compare
  });

  it('for an item you cannot buy, takes the cheapest way in gold, other currencies and all', () => {
    const plan = planItem(book, BLADE, 1, { prices: { [INGOT]: price(10) }, mode: 'instant' });
    expect(plan.choice).toBe(1); // 50 karma and no gold beats crafting for 30 copper
  });

  it('falls back to earning an item with no price or recipe, and only then offers it', () => {
    const plan = planItem(book, SWORD, 1, { prices: { [INGOT]: price(10) }, mode: 'instant' });
    expect(plan.children.find(c => c.id === GIFT)!).toMatchObject({ choice: 'earn', choices: ['earn'] });
    expect(plan.choices).toEqual([0]); // the sword only comes from the forge
  });

  it('uses what the player has before making more, once across the tree', () => {
    const plan = planItem(book, SWORD, 1, { prices: { [BLADE]: price(1000), [INGOT]: price(10) }, mode: 'instant', owned: { [BLADE]: 1, [INGOT]: 2 } });
    const blade = plan.children[0];
    expect([blade.have, blade.runs]).toEqual([1, 1]);
    expect(blade.children[0]).toMatchObject({ id: INGOT, need: 3, have: 2 });
  });

  it('follows the player\'s own pick', () => {
    const plan = planItem(book, BLADE, 2, { prices: { [INGOT]: price(10) }, mode: 'instant', overrides: { [BLADE]: 1 } });
    expect(plan.choice).toBe(1);
    expect(plan.children[0]).toMatchObject({ kind: 'c', id: KARMA, need: 100 });
  });

  it('skips recipes that loop back to an item they are part of', () => {
    const loop: RecipeBook = { ...book, recipes: { 7: [['forge', 1, [['i', 8, 1]]]], 8: [['forge', 1, [['i', 7, 1]]]] } };
    const plan = planItem(loop, 7, 1, { prices: {}, mode: 'instant' });
    expect(plan.children[0].choices).toEqual(['earn']);
  });
});

describe('shoppingList', () => {
  it('sums what to buy, pay, earn and make', () => {
    const plan = planItem(book, SWORD, 2, { prices: { [BLADE]: price(1000), [ORE]: price(30), [INGOT]: price(100) }, mode: 'instant' });
    const list = shoppingList(book, plan);
    // 4 blades → 12 ingots → 6 runs → 12 ore and 48 coin
    expect(list.buy).toEqual([{ kind: 'i', id: ORE, qty: 12, cost: 360 }]);
    expect(list.currencies).toEqual([{ kind: 'c', id: 1, qty: 48, cost: 48 }]);
    expect(list.earn).toEqual([{ kind: 'i', id: GIFT, qty: 2, cost: 0 }]);
    expect(list.crafts.map(c => [c.id, c.runs])).toEqual([[INGOT, 6], [BLADE, 4], [SWORD, 2]]);
    expect(list.total).toBe(408);
  });

  it('adds up several plans that share one inventory', () => {
    const opts = { prices: { [BLADE]: price(1000), [INGOT]: price(10) }, mode: 'instant' as const, owned: { [INGOT]: 3 } };
    const plans = planItems(book, [[BLADE, 1], [BLADE, 1]], opts);
    // The three ingots on hand cover the first blade only
    expect(plans.map(p => p.children[0].have)).toEqual([3, 0]);
    const list = shoppingList(book, plans);
    expect(list.buy).toEqual([{ kind: 'i', id: INGOT, qty: 3, cost: 30 }]);
    expect(list.used).toEqual([{ kind: 'i', id: INGOT, qty: 3, cost: 0 }]);
  });

  it('lists every item a tree can touch', () => {
    expect(recipeIds(book, SWORD).sort()).toEqual([1, 2, 3, 4, 5]);
  });
});
