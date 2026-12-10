// What a build needs before it can be played, and how to tell whether the account has it.
//
// Weapon rules come from the "Weapon usability by professions" table on wiki.guildwars2.com/wiki/Weapon
// (the API's /v2/professions lists weapons per profession but not which hand an elite spec or
// expansion weapon is for). Each entry is [main hand, off hand] for one-handers, or one value:
//   'yes'       core weapon
//   'no' / null not usable there
//   <Elite>     needs that elite spec equipped, or Weaponmaster Training (Secrets of the Obscure)
//   'SotO'      Expanded Weapon Proficiency (the Astral Ward Arsenal achievement)
//   'JW'        land spear: the Lowland Spear Training mastery (Janthir Wilds)

import type { BitNames, BuildSpec, GearUnlock, Goal, ItemUnlock, MasteryUnlock, ProgressContext, SpecUnlock, UpgradeUnlock } from './model';
import { achProgress, bitState, itemState, masteryState, specState } from './progress';
import { newGoalId, plural } from './goals';

export const PROFESSIONS = ['Guardian', 'Revenant', 'Warrior', 'Engineer', 'Ranger', 'Thief', 'Elementalist', 'Mesmer', 'Necromancer'];

export type Hand = 'main' | 'off';
const ONE = 'one', MAIN = 'main', OFF = 'off', TWO = 'two';
// Profession order as in PROFESSIONS
const TABLE: Record<string, string[]> = {
  Axe: [ONE, 'Firebrand/no', 'no/yes', 'yes/yes', 'no/no', 'yes/yes', 'SotO/no', 'no/no', 'Mirage/no', 'yes/no'],
  Dagger: [ONE, 'no/no', 'no/no', 'Spellbreaker/Spellbreaker', 'no/no', 'Soulbeast/yes', 'yes/yes', 'yes/yes', 'Virtuoso/no', 'yes/yes'],
  Mace: [ONE, 'yes/no', 'yes/no', 'yes/yes', 'Mechanist/no', 'SotO/SotO', 'no/no', 'no/no', 'no/no', 'no/no'],
  Pistol: [ONE, 'SotO/SotO', 'no/no', 'no/Bladesworn', 'yes/yes', 'no/no', 'yes/yes', 'SotO/no', 'no/yes', 'Harbinger/no'],
  Sword: [ONE, 'yes/Willbender', 'yes/yes', 'yes/yes', 'Holosmith/no', 'yes/no', 'yes/no', 'Weaver/no', 'yes/yes', 'SotO/SotO'],
  Scepter: [MAIN, 'yes', 'SotO', 'no', 'no', 'no', 'Specter', 'yes', 'yes', 'yes'],
  Focus: [OFF, 'yes', 'no', 'no', 'no', 'no', 'no', 'yes', 'yes', 'yes'],
  Shield: [OFF, 'yes', 'Herald', 'yes', 'yes', 'no', 'no', 'no', 'Chronomancer', 'no'],
  Torch: [OFF, 'yes', 'no', 'Berserker', 'no', 'yes', 'no', 'no', 'yes', 'Scourge'],
  Warhorn: [OFF, 'no', 'no', 'yes', 'no', 'yes', 'no', 'Tempest', 'no', 'yes'],
  Greatsword: [TWO, 'yes', 'Vindicator', 'yes', 'no', 'yes', 'no', 'no', 'yes', 'Reaper'],
  Hammer: [TWO, 'yes', 'yes', 'yes', 'Scrapper', 'Untamed', 'no', 'Catalyst', 'no', 'no'],
  Longbow: [TWO, 'Dragonhunter', 'no', 'yes', 'no', 'yes', 'no', 'no', 'no', 'no'],
  Rifle: [TWO, 'no', 'no', 'yes', 'yes', 'no', 'Deadeye', 'no', 'SotO', 'no'],
  'Short bow': [TWO, 'no', 'Renegade', 'no', 'SotO', 'yes', 'yes', 'no', 'no', 'no'],
  Staff: [TWO, 'yes', 'yes', 'SotO', 'no', 'Druid', 'Daredevil', 'yes', 'yes', 'yes'],
  Spear: [TWO, 'JW', 'JW', 'JW', 'JW', 'JW', 'JW', 'JW', 'JW', 'JW'],
};

/** The rule for a weapon in a hand, or null if the profession can't use it there. */
export function weaponRule(profession: string, weapon: string, hand: Hand): string | null {
  const row = TABLE[weapon];
  const p = PROFESSIONS.indexOf(profession);
  if (!row || p < 0) return null;
  const [kind] = row;
  const cell = row[p + 1];
  let rule: string | null;
  if (kind === ONE) rule = cell.split('/')[hand === MAIN ? 0 : 1];
  else if (kind === OFF) rule = hand === OFF ? cell : null;
  else rule = hand === MAIN ? cell : null; // main-hand-only and two-handers sit in the main hand slot
  return rule && rule !== 'no' ? rule : null;
}

export const isTwoHanded = (weapon: string) => TABLE[weapon]?.[0] === TWO;

// Engineers and Elementalists can't swap weapons, so they only have one land weapon set
export const weaponSetCount = (profession: string) => (profession === 'Engineer' || profession === 'Elementalist' ? 1 : 2);
/**
 * The weapon sets a build uses: both for professions that swap in combat; otherwise the first, and
 * a second only when one is picked (Elementalists and Engineers can swap to it out of combat).
 */
export const buildSets = (build: BuildSpec): [string, string][] =>
  build.sets.slice(0, weaponSetCount(build.profession) > 1 || build.sets[1]?.[0] ? 2 : 1);

/** Weapons a profession can put in a hand, each with its rule. */
export function weaponOptions(profession: string, hand: Hand) {
  return Object.keys(TABLE)
    .map(weapon => ({ weapon, rule: weaponRule(profession, weapon, hand), two: isTwoHanded(weapon) }))
    .filter((o): o is { weapon: string; rule: string; two: boolean } => !!o.rule);
}

export const ruleLabel = (rule: string) => (rule === 'yes' ? '' : rule === 'SotO' ? 'Expanded weapon proficiency'
  : rule === 'JW' ? 'Land spear (Janthir Wilds)' : `${rule} weapon`);

const EXPANSIONS: [string, string, string[]][] = [
  ['HeartOfThorns', 'Heart of Thorns', ['Dragonhunter', 'Herald', 'Berserker', 'Scrapper', 'Druid', 'Daredevil', 'Tempest', 'Chronomancer', 'Reaper']],
  ['PathOfFire', 'Path of Fire', ['Firebrand', 'Renegade', 'Spellbreaker', 'Holosmith', 'Soulbeast', 'Deadeye', 'Weaver', 'Mirage', 'Scourge']],
  ['EndOfDragons', 'End of Dragons', ['Willbender', 'Vindicator', 'Bladesworn', 'Mechanist', 'Untamed', 'Specter', 'Catalyst', 'Virtuoso', 'Harbinger']],
  ['VisionsOfEternity', 'Visions of Eternity', ['Troubadour', 'Paragon', 'Amalgam', 'Ritualist', 'Antiquary', 'Galeshot', 'Conduit', 'Evoker', 'Luminary']],
];
export const SOTO = ['SecretsOfTheObscure', 'Secrets of the Obscure'] as const;
export const JW = ['JanthirWilds', 'Janthir Wilds'] as const;
/** [access code, expansion name] for an elite spec. */
export const specExpansion = (name: string): [string, string] | null => {
  const e = EXPANSIONS.find(([, , specs]) => specs.includes(name));
  return e ? [e[0], e[1]] : null;
};

export const WEAPONMASTER_ACH = 7244; // Weaponmaster Training
export const ARSENAL_ACH = 7781; // Astral Ward Arsenal → Expanded Weapon Proficiency
export const LOWLAND_SPEAR: MasteryUnlock = { kind: 'mastery', id: 42, name: 'Lowland Spear Training', levels: 1 }; // first Lowland Kodan level

// Path of Fire has come with Heart of Thorns for years, and accounts that bought it that way only list PoF
const INCLUDED_WITH: Record<string, string[]> = { heartofthorns: ['pathoffire'] };
const owns = (access: Set<string>, code: string) => {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
  const want = [norm(code), ...(INCLUDED_WITH[norm(code)] || [])];
  return [...access].some(a => want.includes(norm(a)));
};

export interface BuildSlot { set: number; hand: Hand; weapon: string; rule: string | null }

/** status: true = met, false = still needed, null = can't tell without the account. */
export interface BuildCheck { key: string; group: string; label: string; detail: string; status: boolean | null; slot?: BuildSlot }

/** Every requirement of a build goal. */
export function checkBuild(ctx: ProgressContext, goal: Goal, bitNames: BitNames = {}): BuildCheck[] {
  const b = goal.build;
  if (!b) return [];
  const acc = ctx.account;
  const rows: BuildCheck[] = [];
  const achDone = (id: number) => { const p = achProgress(ctx, id); return p.cur >= p.max; };

  const chars = acc?.characters;
  const mine = chars?.filter(c => c.profession === b.profession) || [];
  rows.push({
    key: 'char', group: 'Character', label: `${/^[AEIOU]/.test(b.profession) ? 'An' : 'A'} ${b.profession} character`,
    status: chars ? mine.length > 0 : null,
    detail: !chars ? 'Connect your account (characters permission) to check'
      : mine.length ? mine.map(c => `${c.name} (${c.level})`).join(', ') : 'Make one at character select',
  });

  let specDone = true;
  if (b.elite) {
    const exp = specExpansion(b.elite);
    const u = goal.unlocks?.find((x): x is SpecUnlock => x.kind === 'spec');
    const st = u && specState(ctx, goal, u);
    specDone = !!st?.done;
    if (exp) {
      // The API's access list lags behind new expansions; a character with the spec trained proves it's owned
      const trained = st?.source === 'api';
      rows.push({
        key: 'exp', group: 'Character', label: `Own ${exp[1]}`, detail: `${b.elite} is part of ${exp[1]}`,
        status: trained || (acc?.access ? owns(acc.access, exp[0]) : null),
      });
    }
    rows.push({
      key: 'spec', group: 'Character', label: `${b.elite} trained`, status: specDone,
      detail: st?.trainedOn.length ? `Trained on ${st.trainedOn.join(', ')}` : 'Spend hero points on the elite specialization line, or tick it on the Unlocks tab',
    });
  }

  buildSlots(b).forEach(s => {
    const where = `${s.weapon} · set ${s.set + 1} ${s.hand === 'main' ? (isTwoHanded(s.weapon) ? '' : 'main hand') : 'off hand'}`.trim();
    let status: boolean, detail: string;
    if (!s.rule) { status = false; detail = `${b.profession} can't use this weapon here`; }
    else if (s.rule === 'yes') { status = true; detail = 'Core weapon'; }
    else if (s.rule === b.elite) { status = specDone; detail = `Comes with ${b.elite}`; }
    else if (s.rule === 'SotO') {
      status = achDone(ARSENAL_ACH) && (acc?.access ? owns(acc.access, SOTO[0]) : true);
      detail = 'Expanded Weapon Proficiency: finish Astral Ward Arsenal (Secrets of the Obscure)';
    } else if (s.rule === 'JW') {
      status = masteryState(ctx, LOWLAND_SPEAR).done;
      detail = 'Train Lowland Spear Training, the first Lowland Kodan mastery (Janthir Wilds)';
    } else {
      status = achDone(WEAPONMASTER_ACH);
      detail = `${s.rule} weapon: needs Weaponmaster Training (Secrets of the Obscure) to use it outside ${s.rule}`;
    }
    rows.push({ key: `w${s.set}${s.hand}`, group: 'Weapons', label: where, status, detail, slot: s });
  });

  Object.entries(goal.only || {}).forEach(([ach, bits]) => bits.forEach(bit => {
    rows.push({
      key: `r${ach}:${bit}`, group: 'Relic', label: bitNames[`${ach}:${bit}`]?.name || 'Relic',
      status: !!bitState(ctx, +ach, bit), detail: bitNames[`${ach}:${bit}`]?.hint || 'Unlock it from its relic set achievement',
    });
  }));

  (goal.unlocks || []).filter((u): u is ItemUnlock => u.kind === 'item').forEach(u => {
    const st = itemState(ctx, goal, u);
    rows.push({
      key: `i${u.id}`, group: 'Food and utility', label: u.name, status: st.have == null ? null : st.done,
      detail: st.have == null ? `Keep ${st.need}. Connect your account to count them` : `${st.have} of ${st.need}`,
    });
  });
  return rows;
}

/** The weapons in a build, skipping empty slots. */
export function buildSlots(build: BuildSpec): BuildSlot[] {
  return buildSets(build).flatMap((set, i) => {
    const out: BuildSlot[] = [];
    if (set[0]) out.push({ set: i, hand: MAIN, weapon: set[0], rule: weaponRule(build.profession, set[0], MAIN) });
    if (set[1] && !isTwoHanded(set[0])) out.push({ set: i, hand: OFF, weapon: set[1], rule: weaponRule(build.profession, set[1], OFF) });
    return out;
  });
}

/** What a set of weapons needs beyond the profession itself. */
export function weaponNeeds(build: BuildSpec) {
  const slots = buildSlots(build);
  return {
    weaponmaster: slots.some(s => s.rule && !['yes', 'SotO', 'JW'].includes(s.rule) && s.rule !== build.elite),
    arsenal: slots.some(s => s.rule === 'SotO'),
    spear: slots.some(s => s.rule === 'JW'),
  };
}

// ----- build kits: a goal made of picked unlocks -----

export interface RelicOption { key: string; ach: number; bit: number; set: string; name: string; icon?: string; effect: string; hint: string }
export type SpecOption = Omit<SpecUnlock, 'kind'>;
export type ConsumableOption = Omit<ItemUnlock, 'kind' | 'need'>;
export interface UnlockCatalog { relics: RelicOption[]; specs: SpecOption[]; consumables: ConsumableOption[] }

/**
 * A goal made of picked unlocks. Relics ride on their set achievements; the rest are `unlocks`.
 * With `build`, the weapon unlocks its weapons need are added too.
 */
/** The section a build's relics are listed in. */
export const RELICS_SECTION = 'Relics';

/** True for a build's gear goal: one that plans the pieces a character wears. */
export const isGearGoal = (goal: Goal) => !!goal.unlocks?.some(u => u.kind === 'gear');

/** The character a gear (or runes and sigils) goal is for. */
export const buildCharacter = (goal: Goal) => goal.unlocks?.find(u => u.kind === 'gear' || u.kind === 'upgrade')?.character;

/** A build goal's name where its character is already shown: "Bran's Evoker gear" reads "Evoker gear". */
export const buildLabel = (goal: Goal, who?: string) =>
  who && goal.name.startsWith(`${who}'s `) ? goal.name.slice(who.length + 3).replace(/^./, c => c.toUpperCase()) : goal.name;

export function newUnlockGoal(
  name: string,
  { relics = [], specs = [], consumables = [], build = null, gear = [], upgrades = [] }:
    { relics?: RelicOption[]; specs?: SpecOption[]; consumables?: ConsumableOption[]; build?: BuildSpec | null; gear?: GearUnlock[]; upgrades?: UpgradeUnlock[] },
  need: number,
): Goal & { type: 'custom' } {
  const sections: Goal['sections'] = [];
  const only: Record<number, number[]> = {};
  relics.forEach(r => {
    let section = sections.find(s => s.title === RELICS_SECTION);
    if (!section) sections.push(section = { title: RELICS_SECTION, achievements: [] });
    if (!section.achievements.includes(r.ach)) section.achievements.push(r.ach);
    (only[r.ach] ||= []).push(r.bit);
  });
  const needs = build ? weaponNeeds(build) : { weaponmaster: false, arsenal: false, spear: false };
  const weaponAchs = [needs.weaponmaster && WEAPONMASTER_ACH, needs.arsenal && ARSENAL_ACH].filter((x): x is number => !!x);
  if (weaponAchs.length) sections.push({ title: 'Weapon unlocks', achievements: weaponAchs });

  const weapons = build ? buildSlots(build).length : 0;
  const parts = build
    ? [[build.elite || 'Core', build.profession].join(' '), gear.length ? plural(gear.length, 'gear piece') : weapons && plural(weapons, 'weapon'), relics.length && plural(relics.length, 'relic')]
    : [relics.length && plural(relics.length, 'relic'), specs.length && plural(specs.length, 'elite spec'),
      (['Rune', 'Sigil'] as const).map(t => upgrades.filter(u => u.upgradeType === t).length).map((n, i) => n && plural(n, i ? 'sigil' : 'rune')).filter(Boolean).join(' and ')];
  parts.push(consumables.length && plural(consumables.length, 'consumable'));
  return {
    id: newGoalId(),
    type: 'custom',
    kind: 'Build',
    name: name.trim() || (build ? `${build.elite || 'Core'} ${build.profession}` : 'My build'),
    subtitle: parts.filter(Boolean).join(' · '),
    sections,
    only,
    build,
    unlocks: [
      ...specs.map((s): SpecUnlock => ({ kind: 'spec', ...s })),
      ...(needs.spear ? [LOWLAND_SPEAR] : []),
      ...consumables.map((c): ItemUnlock => ({ kind: 'item', ...c, need })),
      ...gear,
      ...upgrades,
    ],
  };
}

/**
 * An older gear goal's separate runes and sigils goal, folded in (and removed) when the build is
 * edited. Never the gear goal itself, nor any other build: gear goals hold their own runes now.
 */
export function separateUpgradesGoal(goal: Goal, goals: Goal[]): Goal | null {
  if (goal.companion) return goals.find(g => g.id === goal.companion && g.id !== goal.id) || null;
  const who = goal.unlocks?.find(u => u.kind === 'gear')?.character;
  return goals.find(g => g.id !== goal.id && !g.build && !isGearGoal(g)
    && g.unlocks?.some(u => u.kind === 'upgrade' && u.character === who)) || null;
}
