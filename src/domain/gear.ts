// Gear a build wants: which slots a profession fills, what fits in each, and whether the character
// wears it yet.

import type { BuildSpec, GearPiece, GearUnlock, Goal, ProgressContext, UpgradeUnlock } from './model';
import { buildSets, isTwoHanded } from './builds';
import { slotLabel } from './characters';

export const ARMOR_WEIGHT: Record<string, 'Heavy' | 'Medium' | 'Light'> = {
  Guardian: 'Heavy', Revenant: 'Heavy', Warrior: 'Heavy',
  Engineer: 'Medium', Ranger: 'Medium', Thief: 'Medium',
  Elementalist: 'Light', Mesmer: 'Light', Necromancer: 'Light',
};

const RANK: Record<string, number> = { Basic: 0, Fine: 1, Masterwork: 2, Rare: 3, Exotic: 4, Ascended: 5, Legendary: 6 };

/** The build kit's weapon names as the API types them. */
const API_WEAPON: Record<string, string> = { Longbow: 'LongBow', 'Short bow': 'ShortBow', Spear: 'Harpoon' };
export const apiWeapon = (weapon: string) => API_WEAPON[weapon] || weapon;
const KIT_WEAPON = Object.fromEntries(Object.entries(API_WEAPON).map(([kit, api]) => [api, kit]));
/** The build kit's name for an API weapon type. */
export const kitWeapon = (type: string) => KIT_WEAPON[type] || type;

export type GearGroup = 'Armor' | 'Weapons' | 'Trinkets';
export interface GearSlot { slot: string; type: string; group: GearGroup; label: string; weapon?: string }

const ARMOR: [string, string][] = [['Helm', 'Helm'], ['Shoulders', 'Shoulders'], ['Coat', 'Chest'], ['Gloves', 'Gloves'], ['Leggings', 'Legs'], ['Boots', 'Boots']];
const TRINKETS: [string, string, string][] = [
  ['Backpack', 'Back', 'Back'], ['Accessory1', 'Accessory', 'Accessory'], ['Accessory2', 'Accessory', 'Accessory'],
  ['Amulet', 'Amulet', 'Amulet'], ['Ring1', 'Ring', 'Ring'], ['Ring2', 'Ring', 'Ring'],
];

/** Every slot a build fills: armor of the profession's weight, its weapons, and the six trinkets. */
export function gearSlots(build: BuildSpec): GearSlot[] {
  const weight = ARMOR_WEIGHT[build.profession] || 'Heavy';
  const sets = buildSets(build);
  const weapons: GearSlot[] = sets.flatMap((set, i) => {
    const out: GearSlot[] = [];
    const n = sets.length > 1 && sets[1][0] ? ` (set ${i + 1})` : '';
    if (set[0]) out.push({ slot: i ? 'WeaponB1' : 'WeaponA1', type: apiWeapon(set[0]), group: 'Weapons', weapon: set[0], label: `${set[0]}${n}` });
    if (set[1] && !isTwoHanded(set[0])) out.push({ slot: i ? 'WeaponB2' : 'WeaponA2', type: apiWeapon(set[1]), group: 'Weapons', weapon: set[1], label: `${set[1]}, off hand${n}` });
    return out;
  });
  return [
    ...ARMOR.map(([slot, label]): GearSlot => ({ slot, type: `${slot}:${weight}`, group: 'Armor', label })),
    ...weapons,
    ...TRINKETS.map(([slot, type, label]): GearSlot => ({ slot, type, group: 'Trinkets', label })),
  ];
}

/** Two-handed weapons carry two sigils, one-handed ones one. */
export const sigilCount = (weapon?: string) => (weapon && isTwoHanded(weapon) ? 2 : 1);

/** "Berserker's ascended helm", or the legendary's name. */
export function gearTitle(u: GearUnlock, label = slotLabel(u.slot)): string {
  if (u.rarity === 'Legendary') return u.itemName ? `${u.itemName} (legendary ${label.toLowerCase()})` : `Legendary ${label.toLowerCase()}`;
  return [u.stats, u.rarity.toLowerCase(), label.toLowerCase()].filter(Boolean).join(' ');
}

export interface GearState {
  done: boolean;
  fraction: number;
  source: 'api' | 'manual' | '';
  /** What the character wears in the slot now. */
  wearing?: GearPiece;
  /** The piece is right but is missing a rune or sigil. */
  needsUpgrades: number[];
  /** Why what's worn doesn't count yet. */
  reason?: string;
  /** The item to get is already in the account's storage or the Legendary Armory. */
  owned: boolean;
  /** Can't tell: no account, or no gear permission. */
  unknown: boolean;
}

/** Where a hand tick for a gear piece is kept. */
export const gearTickKey = (goal: Goal, u: GearUnlock) => `g:${goal.id}:${u.slot}`;

/** Whether a worn piece is what the slot wants, and if not, why. */
export function gearMatch(u: GearUnlock, p: GearPiece | undefined): string | null {
  if (!p) return 'Nothing equipped';
  if (!p.rarity) return null; // synced before gear details were kept: give it the benefit of the doubt
  if ((RANK[p.rarity] ?? 0) < RANK[u.rarity]) return `Wearing ${p.rarity.toLowerCase()}, needs ${u.rarity.toLowerCase()}`;
  if (u.rarity === 'Legendary' && u.itemId && p.id !== u.itemId) return 'Wearing a different legendary';
  const weapon = !u.type.includes(':') && !['Ring', 'Accessory', 'Amulet', 'Back'].includes(u.type);
  if (weapon && p.type && p.type !== u.type) return `Wearing a ${p.type.toLowerCase()}, needs a ${u.type.toLowerCase()}`;
  // Legendaries can switch to any stats out of combat
  if (u.stats && p.rarity !== 'Legendary' && p.stats && p.stats !== u.stats) return `Wearing ${p.stats}, needs ${u.stats}`;
  return null;
}

export function gearState(ctx: ProgressContext, goal: Goal, u: GearUnlock): GearState {
  const acc = ctx.account;
  const owned = !!u.itemId && !!(acc?.owned?.[u.itemId] || acc?.armory?.has(u.itemId));
  const base = { needsUpgrades: [], owned };
  if (ctx.manual[gearTickKey(goal, u)]) return { ...base, done: true, fraction: 1, source: 'manual', unknown: false };
  const char = acc?.characters?.find(c => c.name === u.character);
  if (!char?.gear) return { ...base, done: false, fraction: 0, source: '', unknown: !acc || !char || char.gear == null };
  const wearing = char.gear.find(p => p.slot === u.slot);
  const reason = gearMatch(u, wearing);
  if (reason) return { ...base, wearing, reason, done: false, fraction: 0, source: '', unknown: false };
  const have = [...(wearing?.upgrades || []), ...(wearing?.infusions || [])];
  const needsUpgrades = (u.upgrades || []).filter(id => !have.includes(id));
  return {
    ...base, wearing, needsUpgrades, source: 'api', unknown: false,
    done: needsUpgrades.length === 0,
    // The piece is the hard part; a missing rune or sigil leaves a little to do
    fraction: needsUpgrades.length ? 0.8 : 1,
  };
}

export interface UpgradeState {
  done: boolean;
  /** Slots already carrying it, of how many should; null when the gear can't be seen. */
  have: number | null;
  need: number;
  source: 'api' | 'manual' | '';
  /** Spare copies in the account's bank, bags or materials. */
  spare: number;
}

export const upgradeTickKey = (goal: Goal, u: UpgradeUnlock) => `up:${goal.id}:${u.itemId}`;

/** "6 × Superior Rune of the Scholar". */
export const upgradeTitle = (u: UpgradeUnlock) => (u.slots.length > 1 ? `${u.slots.length} × ${u.name}` : u.name);

/** How many of the slots a rune or sigil should sit in already carry it. */
export function upgradeState(ctx: ProgressContext, goal: Goal, u: UpgradeUnlock): UpgradeState {
  const acc = ctx.account;
  const spare = acc?.owned?.[u.itemId] || 0;
  const need = u.slots.length;
  if (ctx.manual[upgradeTickKey(goal, u)]) return { done: true, have: need, need, source: 'manual', spare };
  const gear = acc?.characters?.find(c => c.name === u.character)?.gear;
  if (!gear) return { done: false, have: null, need, source: '', spare };
  // A rune in a piece the goal still replaces doesn't count: swapping it out loses the rune
  const planned = (goal.unlocks || []).filter((g): g is GearUnlock => g.kind === 'gear');
  const have = u.slots.filter(s => {
    const worn = gear.find(p => p.slot === s);
    const piece = planned.find(g => g.slot === s);
    return worn?.upgrades?.includes(u.itemId) && !(piece && gearMatch(piece, worn));
  }).length;
  return { done: have >= need, have, need, source: have >= need ? 'api' : '', spare };
}
