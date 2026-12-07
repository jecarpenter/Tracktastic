import { describe, expect, it } from 'vitest';
import { findDependencies, withDependencies } from './dependencies';
import { ach, defsOf, goal } from './testFixtures';

const g = goal({ sections: [{ title: 'Collections', achievements: [1] }] });

describe('findDependencies', () => {
  it('finds prerequisites and follows them, deepest first', () => {
    const defs = defsOf(
      ach(1, { name: 'Final', prerequisites: [2] }),
      ach(2, { name: 'Middle', prerequisites: [3] }),
      ach(3, { name: 'First' }),
    );
    const deps = findDependencies(g, defs, {}, {});
    expect(deps.ids).toEqual([3, 2]);
    expect(deps.reasons[2]).toEqual(['Final stays locked until this is finished.']);
  });

  it('finds the achievement that rewards an item a collection step asks for', () => {
    const defs = defsOf(ach(1, { name: 'Awakening', bits: [{ type: 'Item', id: 500 }] }), ach(9, { name: 'Fen Master' }));
    const deps = findDependencies(g, defs, { '1:0': { name: 'Fen Hero', hint: '' } }, { 500: [9] });
    expect(deps.ids).toEqual([9]);
    expect(deps.reasons[9][0]).toBe('Rewards Fen Hero, which Awakening asks for.');
  });

  it('skips reward sources when the goal already holds one of them', () => {
    const both = goal({ sections: [{ title: 'S', achievements: [1, 9] }] });
    const defs = defsOf(ach(1, { bits: [{ type: 'Item', id: 500 }] }), ach(9));
    expect(findDependencies(both, defs, {}, { 500: [9] }).ids).toEqual([]);
  });

  it('names a second source as an alternative instead of requiring both', () => {
    const defs = defsOf(ach(1, { name: 'Awakening', bits: [{ type: 'Item', id: 500 }] }), ach(8, { name: 'Other way' }));
    const deps = findDependencies(g, defs, {}, { 500: [9, 8] });
    expect(deps.ids).toEqual([9]);
    expect(deps.alternatives).toEqual([8]);
    expect(deps.reasons[9][0]).toContain('Other way also gives it');
  });

  it('only looks at the bits the goal picked', () => {
    const picky = goal({ sections: [{ title: 'S', achievements: [1] }], only: { 1: [1] } });
    const defs = defsOf(ach(1, { bits: [{ type: 'Item', id: 500 }, { type: 'Text' }] }));
    expect(findDependencies(picky, defs, {}, { 500: [9] }).ids).toEqual([]);
  });
});

describe('withDependencies', () => {
  it('adds a leading Prerequisites section only when there is something to add', () => {
    const defs = defsOf(ach(1, { prerequisites: [2] }), ach(2));
    expect(withDependencies(g, defs, {}, {}).sections[0]).toMatchObject({ title: 'Prerequisites', auto: true, achievements: [2] });
    expect(withDependencies(g, defsOf(ach(1)), {}, {})).toBe(g);
  });
});
