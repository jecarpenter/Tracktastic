import { describe, expect, it } from 'vitest';
import { ARSENAL_ACH, checkBuild, separateUpgradesGoal, isTwoHanded, LOWLAND_SPEAR, newUnlockGoal, weaponNeeds, weaponRule, weaponSetCount, WEAPONMASTER_ACH } from './builds';
import type { BuildSpec, SpecUnlock } from './model';
import { account, ctx } from './testFixtures';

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

describe('checkBuild', () => {
  const evoker: SpecUnlock = { kind: 'spec', training: 519, name: 'Evoker', profession: 'Elementalist', icon: '' } as SpecUnlock;
  const goal = { id: 'b', name: 'Evoker', sections: [], build: { profession: 'Elementalist', elite: 'Evoker', sets: [['Staff', ''], ['', '']] as [string, string][] }, unlocks: [evoker] };
  const rows = (over: Parameters<typeof account>[0]) => Object.fromEntries(checkBuild(ctx({ account: account({ characters: [], ...over }) }), goal).map(r => [r.key, r]));

  it('takes a trained spec as proof the expansion is owned, when the access list lags', () => {
    expect(rows({ access: new Set(['JanthirWilds']), specs: {} }).exp.status).toBe(false);
    expect(rows({ access: new Set(['JanthirWilds']), specs: { 519: ['Bran'] } }).exp.status).toBe(true);
  });

  it('counts Heart of Thorns as owned with Path of Fire, and says An Elementalist', () => {
    const tempest = { ...goal, build: { ...goal.build, elite: 'Tempest' }, unlocks: [] };
    const r = Object.fromEntries(checkBuild(ctx({ account: account({ characters: [], access: new Set(['PathOfFire']) }) }), tempest).map(x => [x.key, x]));
    expect(r.exp.status).toBe(true);
    expect(r.char.label).toBe('An Elementalist character');
  });
});

describe('separateUpgradesGoal', () => {
  const gearPiece = { kind: 'gear' as const, slot: 'Helm', type: 'Helm:Light', rarity: 'Ascended' as const, character: 'Bran' };
  const sigil = { kind: 'upgrade' as const, itemId: 1, name: 'Sigil', upgradeType: 'Sigil' as const, slots: ['WeaponA1'], character: 'Bran' };
  const build = { profession: 'Elementalist', elite: 'Evoker', sets: [['Scepter', 'Dagger'], ['', '']] as [string, string][] };

  it('never picks the gear goal itself, now that it holds its own runes and sigils', () => {
    const gear = { id: 'g', name: 'gear', sections: [], build, unlocks: [gearPiece, sigil] };
    expect(separateUpgradesGoal(gear, [gear])).toBeNull();
  });

  it('finds an older separate runes goal for the same character, by link or by character', () => {
    const old = { id: 'r', name: 'runes', sections: [], unlocks: [sigil] };
    const linked = { id: 'g', name: 'gear', sections: [], build, companion: 'r', unlocks: [gearPiece] };
    expect(separateUpgradesGoal(linked, [linked, old])?.id).toBe('r');
    const unlinked = { ...linked, companion: undefined };
    expect(separateUpgradesGoal(unlinked, [unlinked, old])?.id).toBe('r');
    expect(separateUpgradesGoal(unlinked, [unlinked, { ...old, unlocks: [{ ...sigil, character: 'Alt' }] }])).toBeNull();
  });
});
