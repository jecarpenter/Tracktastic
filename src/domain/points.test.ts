import { describe, expect, it } from 'vitest';
import { achievementScore, masteryTotal, pointsFor } from './points';

const tiered = { tiers: [[10, 1], [100, 5], [500, 5]] as [number, number][] };

describe('pointsFor', () => {
  it('counts the tiers reached', () => {
    expect(pointsFor({ id: 1, current: 150 }, tiered)).toBe(6);
    expect(pointsFor({ id: 1, current: 5 }, tiered)).toBe(0);
    expect(pointsFor({ id: 1, done: true, current: 500 }, tiered)).toBe(11);
  });

  it('counts repeats of repeatable achievements, up to their cap', () => {
    const repeatable = { tiers: [[1, 2], [3, 3]] as [number, number][], repeatable: true, cap: 20 };
    expect(pointsFor({ id: 2, current: 1, repeated: 2 }, repeatable)).toBe(12);
    expect(pointsFor({ id: 2, current: 3, repeated: 9 }, repeatable)).toBe(20);
  });

  it('gives nothing for achievements without a known value', () => {
    expect(pointsFor({ id: 3, done: true }, undefined)).toBe(0);
  });
});

describe('totals', () => {
  it('adds every achievement plus the legacy daily and monthly points', () => {
    expect(achievementScore([{ id: 1, current: 150 }, { id: 9, done: true }], { 1: tiered }, 100, 20)).toBe(126);
  });

  it('adds spent mastery points across regions, as the game does', () => {
    expect(masteryTotal({ Tyria: { region: 'Tyria', earned: 40, spent: 30 }, Maguuma: { region: 'Maguuma', earned: 60, spent: 60 } })).toBe(90);
  });
});
