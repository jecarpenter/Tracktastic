import { describe, expect, it } from 'vitest';
import type { CharacterSummary } from './model';
import { assignGoal, goalsFor, goalSuits, playedLabel, sortCharacters } from './characters';
import { goal } from './testFixtures';

const char = (name: string, age: number, profession = 'Guardian'): CharacterSummary => ({ name, profession, level: 80, crafting: [], age });

describe('characters', () => {
  it('puts the main first, then the most played', () => {
    const list = [char('Alt', 100), char('Main', 10), char('Older', 500)];
    expect(sortCharacters(list, 'Main').map(c => c.name)).toEqual(['Main', 'Older', 'Alt']);
    expect(sortCharacters(list).map(c => c.name)).toEqual(['Older', 'Alt', 'Main']);
  });

  it('gives goals to characters and back to the account', () => {
    const a = goal({ id: 'a' }), b = goal({ id: 'b' });
    let prefs = assignGoal({ main: 'Lumi' }, 'a', 'Lumi');
    prefs = assignGoal(prefs, 'b', 'Alt');
    expect(goalsFor([a, b], prefs, 'Lumi')).toEqual([a]);
    prefs = assignGoal(prefs, 'a', null);
    expect(prefs).toEqual({ main: 'Lumi', goals: { b: 'Alt' } });
  });

  it('suggests builds and elite specs for the right profession', () => {
    const build = goal({ build: { profession: 'Guardian', elite: null, sets: [] } });
    expect(goalSuits(build, char('A', 0))).toBe(true);
    expect(goalSuits(build, char('B', 0, 'Thief'))).toBe(false);
    expect(goalSuits(goal({}), char('A', 0))).toBe(false);
  });

  it('writes time played in hours, or minutes under an hour', () => {
    expect(playedLabel(1_883_000)).toBe('523 hours');
    expect(playedLabel(3600)).toBe('1 hour');
    expect(playedLabel(600)).toBe('10 minutes');
  });
});
