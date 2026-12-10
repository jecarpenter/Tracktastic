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

describe('goalPlan for gear', () => {
  it('groups pieces by armor, weapons and trinkets, in hero panel order, labelled by slot', () => {
    const piece = (slot: string, type: string) => ({ kind: 'gear' as const, slot, type, rarity: 'Ascended' as const, stats: 'Celestial', character: 'Bran' });
    const g = goal({ id: 'g', unlocks: [piece('Ring1', 'Ring'), piece('Coat', 'Coat:Light'), piece('WeaponA1', 'Scepter'), piece('Helm', 'Helm:Light'), piece('Backpack', 'Back')] });
    const plan = goalPlan(ctx({}), g)!;
    expect(plan.phases.map(p => [p.title, p.items.map(i => i.slot)])).toEqual([
      ['Armor', ['Helm', 'Chest']], ['Weapons', ['Main hand']], ['Back and trinkets', ['Back', 'Ring 1']],
    ]);
  });
});

describe('goalPlan for a build relic', () => {
  it('makes the relic one Relic row, opened at the achievement that earns it', () => {
    const defs = defsOf(
      ach(10, { name: 'Relics Set 4', bits: [{ type: 'Item', id: 500 }, { type: 'Item', id: 501 }] }),
      ach(20, { name: 'Code of Creation Mastery', tiers: [{ count: 25, points: 5 }] }),
    );
    const g = goal({
      unlocks: [{ kind: 'gear', slot: 'Helm', type: 'Helm:Light', rarity: 'Ascended', character: 'Bran' }],
      only: { 10: [1] },
      sections: [
        { title: 'Prerequisites', auto: true, achievements: [20], reasons: { 20: ['Rewards Relic of the Last Tyrant, which Relics Set 4 asks for.'] }, rewardsFor: { 20: [10] } },
        { title: 'Relics', achievements: [10] },
      ],
    });
    const plan = goalPlan(ctx({ defs }), g, { bitNames: { '10:1': { name: 'Relic of the Last Tyrant', hint: '' } } })!;
    expect(plan.phases.find(p => p.id === 'collect')).toBeUndefined();
    const relic = plan.phases.find(p => p.id === 'trinkets')!.items.at(-1)!;
    expect(relic).toMatchObject({ slot: 'Relic', title: 'Relic of the Last Tyrant', key: 'a:20', detail: 'Earned from Code of Creation Mastery', done: false });
  });
});

describe('goalPlan focus', () => {
  const g = goal({ unlocks: [
    { kind: 'gear', slot: 'Helm', type: 'Helm:Light', rarity: 'Ascended', stats: 'Celestial', character: 'Bran' },
    { kind: 'gear', slot: 'Gloves', type: 'Gloves:Light', rarity: 'Ascended', stats: 'Celestial', character: 'Bran' },
  ] });
  it('puts the step the player picked first, and falls back to the suggestion', () => {
    const suggested = goalPlan(ctx(), g)!;
    const other = suggested.phases.flatMap(p => p.items).find(i => i !== suggested.next)!;
    const picked = goalPlan(ctx(), { ...g, focus: other.key })!;
    expect(picked.next?.key).toBe(other.key);
    expect(picked.picked).toBe(true);
    expect(suggested.picked).toBe(false);
    expect(goalPlan(ctx(), { ...g, focus: 'gone' })!.next?.key).toBe(suggested.next?.key);
  });
});
