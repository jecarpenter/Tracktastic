import { describe, expect, it } from 'vitest';
import type { CharacterSummary, GearUnlock, UpgradeUnlock } from './model';
import { gearSlots, gearState, gearTitle, upgradeState, upgradeTitle } from './gear';
import { account, ctx, goal } from './testFixtures';

const helm: GearUnlock = { kind: 'gear', slot: 'Helm', type: 'Helm:Heavy', rarity: 'Ascended', stats: "Berserker's", character: 'Lumi', upgrades: [24836] };
const lumi = (gear: CharacterSummary['gear']): CharacterSummary => ({ name: 'Lumi', profession: 'Guardian', level: 80, crafting: [], gear });
const state = (u: GearUnlock, gear: CharacterSummary['gear'], manual = {}) =>
  gearState(ctx({ account: account({ characters: [lumi(gear)] }), manual }), goal({ id: 'g' }), u);

describe('gear', () => {
  it('lists armor of the right weight, the weapons and the trinkets', () => {
    const slots = gearSlots({ profession: 'Guardian', elite: null, sets: [['Greatsword', ''], ['Sword', 'Focus']] });
    expect(slots.map(s => `${s.slot}=${s.type}`)).toEqual([
      'Helm=Helm:Heavy', 'Shoulders=Shoulders:Heavy', 'Coat=Coat:Heavy', 'Gloves=Gloves:Heavy', 'Leggings=Leggings:Heavy', 'Boots=Boots:Heavy',
      'WeaponA1=Greatsword', 'WeaponB1=Sword', 'WeaponB2=Focus',
      'Backpack=Back', 'Accessory1=Accessory', 'Accessory2=Accessory', 'Amulet=Amulet', 'Ring1=Ring', 'Ring2=Ring',
    ]);
    // Elementalists have one weapon set unless they add a second; long names follow the API
    expect(gearSlots({ profession: 'Elementalist', elite: null, sets: [['Short bow', ''], ['', '']] }).filter(s => s.group === 'Weapons'))
      .toEqual([{ slot: 'WeaponA1', type: 'ShortBow', group: 'Weapons', weapon: 'Short bow', label: 'Short bow' }]);
    expect(gearSlots({ profession: 'Elementalist', elite: null, sets: [['Short bow', ''], ['Staff', '']] }).filter(s => s.group === 'Weapons').map(s => s.label))
      .toEqual(['Short bow (set 1)', 'Staff (set 2)']);
  });

  it('counts a slot once the character wears the right rarity, stats and upgrades', () => {
    const worn = { slot: 'Helm', id: 1, rarity: 'Ascended', stats: "Berserker's", type: 'Helm' };
    expect(state(helm, [{ ...worn, upgrades: [24836] }])).toMatchObject({ done: true, fraction: 1, source: 'api' });
    expect(state(helm, [worn])).toMatchObject({ done: false, fraction: 0.8, needsUpgrades: [24836] });
    expect(state(helm, [{ ...worn, rarity: 'Exotic' }])).toMatchObject({ done: false, reason: 'Wearing exotic, needs ascended' });
    expect(state(helm, [{ ...worn, stats: 'Celestial' }])).toMatchObject({ done: false, reason: "Wearing Celestial, needs Berserker's" });
    // A legendary can take any stats
    expect(state(helm, [{ ...worn, rarity: 'Legendary', stats: 'Celestial', upgrades: [24836] }])).toMatchObject({ done: true });
    expect(state(helm, [])).toMatchObject({ done: false, reason: 'Nothing equipped' });
  });

  it('checks the weapon type and a picked legendary', () => {
    const gs: GearUnlock = { kind: 'gear', slot: 'WeaponA1', type: 'Greatsword', rarity: 'Legendary', itemId: 30704, character: 'Lumi' };
    expect(state(gs, [{ slot: 'WeaponA1', id: 30704, rarity: 'Legendary', type: 'Greatsword' }]).done).toBe(true);
    expect(state(gs, [{ slot: 'WeaponA1', id: 30703, rarity: 'Legendary', type: 'Greatsword' }]).reason).toBe('Wearing a different legendary');
    const asc = { ...gs, rarity: 'Ascended' as const, itemId: undefined };
    expect(state(asc, [{ slot: 'WeaponA1', id: 5, rarity: 'Ascended', type: 'Hammer' }]).reason).toBe('Wearing a hammer, needs a greatsword');
  });

  it('takes a hand tick, and can’t tell without the gear permission', () => {
    expect(state(helm, null, { 'g:g:Helm': true })).toMatchObject({ done: true, source: 'manual' });
    expect(state(helm, null)).toMatchObject({ done: false, unknown: true });
  });

  it('names a slot by stats, rarity and slot', () => {
    expect(gearTitle(helm, 'Helm')).toBe("Berserker's ascended helm");
    expect(gearTitle({ ...helm, rarity: 'Legendary', itemName: 'Perfected Envoy Helmet' }, 'Helm')).toBe('Perfected Envoy Helmet (legendary helm)');
  });

  it('counts a rune by the armor pieces carrying it, and spares in storage', () => {
    const rune: UpgradeUnlock = { kind: 'upgrade', itemId: 24836, name: 'Superior Rune of the Scholar', upgradeType: 'Rune', slots: ['Helm', 'Coat', 'Boots'], character: 'Lumi' };
    expect(upgradeTitle(rune)).toBe('3 × Superior Rune of the Scholar');
    const gear = [{ slot: 'Helm', id: 1, upgrades: [24836] }, { slot: 'Coat', id: 2, upgrades: [24836] }, { slot: 'Boots', id: 3, upgrades: [1] }];
    const at = (g: CharacterSummary['gear'], owned = {}) => upgradeState(ctx({ account: account({ characters: [lumi(g)], owned }) }), goal({ id: 'g' }), rune);
    expect(at(gear, { 24836: 2 })).toMatchObject({ done: false, have: 2, need: 3, spare: 2, source: '' });
    expect(at(gear.map(p => ({ ...p, upgrades: [24836] })))).toMatchObject({ done: true, have: 3, source: 'api' });
    expect(at(null)).toMatchObject({ done: false, have: null });
  });

  it('ignores a rune in a piece the goal still replaces', () => {
    const rune: UpgradeUnlock = { kind: 'upgrade', itemId: 24836, name: 'Rune', upgradeType: 'Rune', slots: ['Helm'], character: 'Lumi' };
    const g = goal({ id: 'g', unlocks: [{ ...helm, upgrades: undefined }, rune] });
    const at = (rarity: string) => upgradeState(ctx({ account: account({ characters: [lumi([{ slot: 'Helm', id: 1, rarity, stats: "Berserker's", type: 'Helm', upgrades: [24836] }])] }) }), g, rune);
    expect(at('Exotic')).toMatchObject({ done: false, have: 0 });
    expect(at('Ascended')).toMatchObject({ done: true, have: 1 });
  });
});
