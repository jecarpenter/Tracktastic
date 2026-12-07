import { describe, expect, it } from 'vitest';
import { ARSENAL_ACH, isTwoHanded, LOWLAND_SPEAR, newUnlockGoal, weaponNeeds, weaponRule, weaponSetCount, WEAPONMASTER_ACH } from './builds';
import type { BuildSpec } from './model';

const build = (profession: string, elite: string | null, ...sets: [string, string][]): BuildSpec => ({ profession, elite, sets });

describe('weaponRule', () => {
  it('knows which hand a weapon goes in', () => {
    expect(weaponRule('Guardian', 'Sword', 'main')).toBe('yes');
    expect(weaponRule('Guardian', 'Sword', 'off')).toBe('Willbender');
    expect(weaponRule('Guardian', 'Focus', 'main')).toBeNull();
    expect(weaponRule('Guardian', 'Focus', 'off')).toBe('yes');
    expect(weaponRule('Thief', 'Greatsword', 'main')).toBeNull();
  });

  it('puts two-handers in the main hand only', () => {
    expect(isTwoHanded('Greatsword')).toBe(true);
    expect(weaponRule('Warrior', 'Greatsword', 'off')).toBeNull();
  });
});

describe('weaponSetCount', () => {
  it('gives Engineers and Elementalists one set', () => {
    expect(weaponSetCount('Engineer')).toBe(1);
    expect(weaponSetCount('Elementalist')).toBe(1);
    expect(weaponSetCount('Warrior')).toBe(2);
  });
});

describe('weaponNeeds', () => {
  it('needs nothing extra for core weapons or the elite’s own', () => {
    expect(weaponNeeds(build('Guardian', 'Willbender', ['Sword', 'Sword']))).toEqual({ weaponmaster: false, arsenal: false, spear: false });
  });

  it('needs Weaponmaster Training for another elite’s weapon', () => {
    expect(weaponNeeds(build('Guardian', null, ['Longbow', ''])).weaponmaster).toBe(true);
  });

  it('needs the SotO arsenal and the spear mastery where they apply', () => {
    expect(weaponNeeds(build('Revenant', null, ['Scepter', ''])).arsenal).toBe(true);
    expect(weaponNeeds(build('Warrior', null, ['Spear', ''])).spear).toBe(true);
  });
});

describe('newUnlockGoal', () => {
  it('turns picks into sections and unlocks, with the weapon unlocks the build needs', () => {
    const g = newUnlockGoal('', {
      relics: [{ key: 'r', ach: 100, bit: 2, set: 'Set', name: 'Relic', effect: '', hint: '' }],
      consumables: [{ id: 5, name: 'Soup' }],
      build: build('Revenant', null, ['Scepter', ''], ['Spear', '']),
    }, 25);
    expect(g.name).toBe('Core Revenant');
    expect(g.kind).toBe('Build');
    expect(g.only).toEqual({ 100: [2] });
    expect(g.sections.map(s => s.title)).toEqual(['Relics', 'Weapon unlocks']);
    expect(g.sections[1].achievements).toEqual([ARSENAL_ACH]);
    expect(g.sections[1].achievements).not.toContain(WEAPONMASTER_ACH);
    expect(g.unlocks).toEqual([LOWLAND_SPEAR, { kind: 'item', id: 5, name: 'Soup', need: 25 }]);
  });
});
