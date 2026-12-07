import { describe, expect, it } from 'vitest';
import { groupGoals, newCustomGoal, resolveGoal } from './goals';
import { goal } from './testFixtures';

describe('resolveGoal', () => {
  const featured = new Map([['aurora', goal({ id: 'aurora', name: 'Aurora' })]]);

  it('looks featured goals up by id and keeps their paused flag', () => {
    expect(resolveGoal({ id: 'aurora', type: 'featured', paused: true }, featured)).toMatchObject({ name: 'Aurora', paused: true });
  });

  it('drops featured goals that no longer exist', () => {
    expect(resolveGoal({ id: 'gone', type: 'featured' }, featured)).toBeNull();
  });

  it('returns custom goals as stored', () => {
    const custom = { ...goal({ id: 'mine' }), type: 'custom' as const };
    expect(resolveGoal(custom, featured)).toMatchObject({ id: 'mine' });
  });
});

describe('groupGoals', () => {
  it('groups by kind, with builds and the player’s own collections named', () => {
    const groups = groupGoals([goal({ id: 'a', kind: 'Legendaries' }), goal({ id: 'b', kind: 'Build' }), goal({ id: 'c' })]);
    expect(groups.map(([name, list]) => [name, list.map(g => g.id)])).toEqual(
      expect.arrayContaining([['Legendaries', ['a']], ['Builds', ['b']], ['My collections', ['c']]]),
    );
  });
});

describe('newCustomGoal', () => {
  it('makes one section per category, in pick order', () => {
    const names: Record<number, string> = { 1: 'Mounts', 2: 'Story' };
    const g = newCustomGoal(' Skyscale ', [{ id: 10, category: 1 }, { id: 11, category: 2 }, { id: 12, category: 1 }], a => names[a.category!]);
    expect(g.name).toBe('Skyscale');
    expect(g.subtitle).toBe('3 achievements');
    expect(g.sections).toEqual([{ title: 'Mounts', achievements: [10, 12] }, { title: 'Story', achievements: [11] }]);
  });

  it('falls back to a default name', () => {
    expect(newCustomGoal('  ', [], () => undefined).name).toBe('My goal');
  });
});
