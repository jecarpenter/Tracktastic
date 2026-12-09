import { describe, expect, it } from 'vitest';
import { goalPlan, stepTarget } from './plan';
import { account, ach, ctx, defsOf, goal } from './testFixtures';

const bits = (n: number) => Array.from({ length: n }, () => ({ type: 'Text' as const }));

describe('goalPlan', () => {
  it('puts collections after their prerequisites, whatever order the goal lists them in', () => {
    const defs = defsOf(ach(1, { name: 'Third', prerequisites: [2], bits: bits(2) }), ach(2, { name: 'Second', prerequisites: [3], bits: bits(2) }), ach(3, { name: 'First', bits: bits(2) }));
    const g = goal({ sections: [{ title: 'S', achievements: [1, 2, 3] }] });
    const plan = goalPlan(ctx({ defs }), g)!;
    expect(plan.phases.find(p => p.id === 'collect')!.items.map(i => i.title)).toEqual(['First', 'Second', 'Third']);
    // Only the first can start; the next step skips the locked ones
    expect(plan.next?.title).toBe('First');
    expect(plan.phases[0].items[1].lockedBy).toEqual(['First']);
  });

  it('starts with the unlock steps, puts a reward after its collection and the crafting last', () => {
    const defs = defsOf(ach(1, { name: 'Awakening', bits: bits(1) }));
    const g = goal({
      itemId: 99,
      sections: [{ title: 'S', achievements: [1] }],
      steps: [['seed', 'Buy the seed', 'Unlocks Awakening'], ['valor', 'Gift of Valor', 'Reward for Awakening', 5], ['forge', 'Forge it', 'Mystic Forge']],
    });
    const plan = goalPlan(ctx({ defs }), g)!;
    expect(plan.phases.map(p => [p.id, p.items.map(i => i.title)])).toEqual([
      ['start', ['Buy the seed']],
      ['collect', ['Awakening', 'Gift of Valor']],
      ['make', ['Forge it']],
    ]);
    expect(plan.next?.title).toBe('Buy the seed');
  });

  it('lists time gates and daily crafts to start early, without counting them as steps', () => {
    const g = goal({ itemId: 99, timeGates: [{ text: 'Druid Runestones, one a day', days: 16 }], steps: [['forge', 'Forge it', '']] });
    const plan = goalPlan(ctx(), g, { daily: [{ name: 'Lump of Mithrillium', left: 3, madeToday: false }], materials: { left: 4, summary: '4 things to buy' } })!;
    const early = plan.phases.find(p => p.id === 'early')!;
    expect(early.items.map(i => i.title)).toEqual(['Druid Runestones, one a day', 'Make your daily crafts every day']);
    expect(plan.total).toBe(2); // gather + forge
    expect(plan.next?.title).toBe('Gather the shopping list');
  });

  it('counts everything as done once the account has the mount', () => {
    const defs = defsOf(ach(1, { bits: bits(3) }));
    const g = goal({ mountType: 'skyscale', sections: [{ title: 'S', achievements: [1] }], steps: [['a', 'Talk to Gorrik', '']], timeGates: [{ text: 'Wait' }] });
    const plan = goalPlan(ctx({ defs, account: account({ mounts: new Set(['skyscale']) }) }), g)!;
    expect(plan.done).toBe(plan.total);
    expect(plan.next).toBeNull();
    expect(plan.phases.some(p => p.id === 'early')).toBe(false);
  });

  it('has no plan for wardrobe collections', () => {
    expect(goalPlan(ctx(), goal({ wardrobe: 'minis' }))).toBeNull();
  });
});

describe('stepTarget', () => {
  it('points a reward at its achievement, by name or by its reward item, and anything else with an item at the recipe', () => {
    const defs = defsOf(ach(1, { name: 'Awakening' }), ach(2, { name: 'Other', rewards: [{ type: 'Item', id: 7 }] }));
    const g = goal({ sections: [{ title: 'S', achievements: [1, 2] }] });
    const c = ctx({ defs });
    expect(stepTarget(c, g, ['a', 'Gift', 'Reward for Awakening (needs 5 ingots)', 5])).toEqual({ kind: 'achievement', id: 1 });
    expect(stepTarget(c, g, ['b', 'Spark', 'From the collection', 7])).toEqual({ kind: 'achievement', id: 2 });
    expect(stepTarget(c, g, ['c', 'Gift of Might', 'Mystic Forge', 9])).toEqual({ kind: 'item', id: 9 });
    expect(stepTarget(c, g, ['d', 'Talk to Gorrik', ''])).toBeNull();
  });
});
