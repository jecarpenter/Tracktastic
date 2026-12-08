import { describe, expect, it } from 'vitest';
import { achProgress, bitState, countState, craftState, goalSummary, itemState, masteryState, stepState } from './progress';
import { account, ach, ctx, defsOf, goal } from './testFixtures';

const bits = (n: number) => Array.from({ length: n }, () => ({ type: 'Text' as const }));

describe('bitState', () => {
  it('prefers the API over a manual tick', () => {
    const c = ctx({ account: account({ progress: { 1: { id: 1, bits: [0] } } }), manual: { 'b:1:0': true, 'b:1:1': true } });
    expect(bitState(c, 1, 0)).toBe('api');
    expect(bitState(c, 1, 1)).toBe('manual');
    expect(bitState(c, 1, 2)).toBe('');
  });

  it('counts every bit of a finished achievement as done', () => {
    const c = ctx({ account: account({ progress: { 1: { id: 1, done: true } } }) });
    expect(bitState(c, 1, 5)).toBe('api');
  });
});

describe('countState', () => {
  it('takes the higher of API and manual progress, capped at the last tier', () => {
    const defs = defsOf(ach(1, { tiers: [{ count: 5, points: 1 }, { count: 10, points: 1 }] }));
    const c = ctx({ defs, account: account({ progress: { 1: { id: 1, current: 4 } } }), manual: { 'c:1': 99 } });
    expect(countState(c, 1)).toEqual({ max: 10, api: 4, value: 10 });
  });
});

describe('achProgress', () => {
  it('limits progress to the bits a goal picked', () => {
    const defs = defsOf(ach(1, { bits: bits(4) }));
    const c = ctx({ defs, manual: { 'b:1:0': true, 'b:1:3': true } });
    expect(achProgress(c, 1)).toEqual({ cur: 2, max: 4 });
    expect(achProgress(c, 1, [0, 1])).toEqual({ cur: 1, max: 2 });
  });

  it('treats an unknown achievement as not started', () => {
    expect(achProgress(ctx(), 999)).toEqual({ cur: 0, max: 1 });
  });
});

describe('unlock states', () => {
  it('mastery: API levels count, a manual number can top them up', () => {
    const u = { kind: 'mastery' as const, id: 7, name: 'Gliding', levels: 3 };
    expect(masteryState(ctx({ account: account({ masteries: { 7: 3 } }) }), u)).toMatchObject({ done: true, source: 'api' });
    expect(masteryState(ctx({ account: account({ masteries: { 7: 1 } }), manual: { 'm:7': 3 } }), u)).toMatchObject({ done: true, source: 'manual', api: 1 });
    expect(masteryState(ctx({ account: account({ masteries: { 7: 1 } }) }), u)).toMatchObject({ done: false, have: 1, need: 3 });
  });

  it('craft: uses the best character', () => {
    const u = { kind: 'craft' as const, discipline: 'Weaponsmith', rating: 500 };
    const characters = [
      { name: 'A', profession: 'Warrior', level: 80, crafting: [{ discipline: 'Weaponsmith', rating: 400 }] },
      { name: 'B', profession: 'Thief', level: 80, crafting: [{ discipline: 'Weaponsmith', rating: 500 }] },
    ];
    expect(craftState(ctx({ account: account({ characters }) }), u)).toMatchObject({ done: true, source: 'api', have: 500, who: 'B' });
    expect(craftState(ctx({ account: account({ characters: [] }) }), u)).toMatchObject({ done: false, have: 0 });
    expect(craftState(ctx(), u)).toMatchObject({ done: false, have: null });
  });

  it('item: a per-goal target overrides the default', () => {
    const g = goal({ id: 'food' });
    const u = { kind: 'item' as const, id: 12, name: 'Soup', need: 50 };
    const c = ctx({ account: account({ owned: { 12: 30 } }) });
    expect(itemState(c, g, u)).toMatchObject({ done: false, have: 30, need: 50 });
    expect(itemState({ ...c, manual: { 'n:food:12': 25 } }, g, u)).toMatchObject({ done: true, need: 25 });
  });
});

describe('stepState', () => {
  it('is done by a manual tick or by holding the proof item', () => {
    const g = goal({ id: 'leg' });
    expect(stepState(ctx({ manual: { 's:leg:gift': true } }), g, ['gift', 'Gift', ''])).toBe('manual');
    expect(stepState(ctx({ account: account({ owned: { 55: 1 } }) }), g, ['gift', 'Gift', '', 55])).toBe('api');
    expect(stepState(ctx(), g, ['gift', 'Gift', '', 55])).toBe('');
  });
});

describe('goalSummary', () => {
  it('weighs each achievement equally, however many steps it has', () => {
    const defs = defsOf(ach(1, { bits: bits(40) }), ach(2, { bits: bits(2) }));
    const g = goal({ sections: [{ title: 'S', achievements: [1, 2] }] });
    // Achievement 2 finished, achievement 1 untouched: half the goal
    const c = ctx({ defs, account: account({ progress: { 2: { id: 2, done: true } } }) });
    expect(goalSummary(c, g)).toMatchObject({ done: 1, total: 2, pct: 50 });
  });

  it('counts a half-stocked consumable as half an unlock', () => {
    const g = goal({ unlocks: [{ kind: 'item', id: 12, name: 'Soup', need: 10 }] });
    const c = ctx({ account: account({ owned: { 12: 5 } }) });
    expect(goalSummary(c, g)).toMatchObject({ unlocksDone: 0, unlocksTotal: 1, pct: 50 });
  });

  it('goes by steps when a goal has nothing else', () => {
    const g = goal({ id: 'leg', steps: [['a', 'A', ''], ['b', 'B', ''], ['c', 'C', ''], ['d', 'D', '']] });
    expect(goalSummary(ctx({ manual: { 's:leg:a': true } }), g)).toMatchObject({ steps: 1, stepMax: 4, pct: 25 });
  });

  it('counts a mount the account already has as done, whatever route it took', () => {
    const defs = defsOf(ach(1, { bits: bits(14) }));
    const g = goal({ id: 'sky', mountType: 'skyscale', sections: [{ title: 'S', achievements: [1] }], steps: [['a', 'A', '']] });
    const c = ctx({ defs, account: account({ mounts: new Set(['skyscale']) }) });
    expect(goalSummary(c, g)).toMatchObject({ owned: true, done: 1, total: 1, steps: 1, stepMax: 1, pct: 100 });
    expect(stepState(c, g, ['a', 'A', ''])).toBe('api');
    expect(goalSummary(ctx({ defs }), g)).toMatchObject({ owned: false, done: 0, pct: 0 });
  });

  it('still counts an owned mount\'s mastery track on its own', () => {
    const g = goal({ mountType: 'raptor', steps: [['a', 'A', '']], unlocks: [{ kind: 'mastery', id: 14, name: 'Raptor', levels: 4 }] });
    const c = ctx({ account: account({ mounts: new Set(['raptor']), masteries: { 14: 2 } }) });
    expect(goalSummary(c, g)).toMatchObject({ owned: true, steps: 1, unlocksDone: 0, pct: 50 });
  });

  it('uses the wishlist for wardrobe goals when there is one', () => {
    const g = goal({ wardrobe: 'gliders' });
    const c = ctx({
      account: account({ wardrobe: { gliders: new Set([1, 2, 3]) } }),
      manual: { 'w:gliders:1': true, 'w:gliders:9': true },
      wardrobeTotals: { gliders: 100 },
    });
    expect(goalSummary(c, g).pct).toBe(50);
    expect(goalSummary({ ...c, manual: {} }, g).pct).toBe(3);
  });
});
