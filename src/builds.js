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

import { achProgress, bitState, unlockState } from './progress';

export const PROFESSIONS = ['Guardian', 'Revenant', 'Warrior', 'Engineer', 'Ranger', 'Thief', 'Elementalist', 'Mesmer', 'Necromancer'];

const ONE = 'one', MAIN = 'main', OFF = 'off', TWO = 'two';
// Profession order as in PROFESSIONS
const TABLE = {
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

/** The rule for a weapon in a hand ('main' | 'off'), or null if the profession can't use it there. */
export function weaponRule(profession, weapon, hand) {
  const row = TABLE[weapon];
  const p = PROFESSIONS.indexOf(profession);
  if (!row || p < 0) return null;
  const [kind] = row;
  const cell = row[p + 1];
  let rule;
  if (kind === ONE) rule = cell.split('/')[hand === MAIN ? 0 : 1];
  else if (kind === OFF) rule = hand === OFF ? cell : null;
  else rule = hand === MAIN ? cell : null; // main-hand-only and two-handers sit in the main hand slot
  return rule && rule !== 'no' ? rule : null;
}

export const isTwoHanded = weapon => TABLE[weapon]?.[0] === TWO;

// Engineers and Elementalists can't swap weapons, so they only have one land weapon set
export const weaponSetCount = profession => (profession === 'Engineer' || profession === 'Elementalist' ? 1 : 2);

/** Weapons a profession can put in a hand, each with its rule. */
export function weaponOptions(profession, hand) {
  return Object.keys(TABLE)
    .map(weapon => ({ weapon, rule: weaponRule(profession, weapon, hand), two: isTwoHanded(weapon) }))
    .filter(o => o.rule);
}

export const ruleLabel = rule => (rule === 'yes' ? '' : rule === 'SotO' ? 'Expanded weapon proficiency'
  : rule === 'JW' ? 'Land spear (Janthir Wilds)' : `${rule} weapon`);

const EXPANSIONS = [
  ['HeartOfThorns', 'Heart of Thorns', ['Dragonhunter', 'Herald', 'Berserker', 'Scrapper', 'Druid', 'Daredevil', 'Tempest', 'Chronomancer', 'Reaper']],
  ['PathOfFire', 'Path of Fire', ['Firebrand', 'Renegade', 'Spellbreaker', 'Holosmith', 'Soulbeast', 'Deadeye', 'Weaver', 'Mirage', 'Scourge']],
  ['EndOfDragons', 'End of Dragons', ['Willbender', 'Vindicator', 'Bladesworn', 'Mechanist', 'Untamed', 'Specter', 'Catalyst', 'Virtuoso', 'Harbinger']],
  ['VisionsOfEternity', 'Visions of Eternity', ['Troubadour', 'Paragon', 'Amalgam', 'Ritualist', 'Antiquary', 'Galeshot', 'Conduit', 'Evoker', 'Luminary']],
];
export const SOTO = ['SecretsOfTheObscure', 'Secrets of the Obscure'];
export const JW = ['JanthirWilds', 'Janthir Wilds'];
export const specExpansion = name => {
  const e = EXPANSIONS.find(([, , specs]) => specs.includes(name));
  return e && [e[0], e[1]];
};

export const WEAPONMASTER_ACH = 7244; // Weaponmaster Training
export const ARSENAL_ACH = 7781; // Astral Ward Arsenal → Expanded Weapon Proficiency
export const LOWLAND_SPEAR = { kind: 'mastery', id: 42, name: 'Lowland Spear Training', levels: 1 }; // first Lowland Kodan level

const owns = (access, code) => {
  const norm = s => s.toLowerCase().replace(/[^a-z]/g, '');
  return [...access].some(a => norm(a) === norm(code));
};

/**
 * Every requirement of a build goal: [{ key, group, label, detail, status, slot? }].
 * status: true = met, false = still needed, null = can't tell without the account.
 */
export function checkBuild(ctx, goal, bitNames = {}) {
  const b = goal.build;
  const acc = ctx.account;
  const rows = [];
  const achDone = id => { const p = achProgress(ctx, id); return p.cur >= p.max; };

  const chars = acc?.characters;
  const mine = chars?.filter(c => c.profession === b.profession) || [];
  rows.push({
    key: 'char', group: 'Character', label: `A ${b.profession} character`,
    status: chars ? mine.length > 0 : null,
    detail: !chars ? 'Connect your account (characters permission) to check'
      : mine.length ? mine.map(c => `${c.name} (${c.level})`).join(', ') : 'Make one at character select',
  });

  let specDone = true;
  if (b.elite) {
    const exp = specExpansion(b.elite);
    if (exp) {
      rows.push({
        key: 'exp', group: 'Character', label: `Own ${exp[1]}`, detail: `${b.elite} is part of ${exp[1]}`,
        status: acc?.access ? owns(acc.access, exp[0]) : null,
      });
    }
    const u = goal.unlocks?.find(x => x.kind === 'spec');
    const st = u && unlockState(ctx, goal, u);
    specDone = !!st?.done;
    rows.push({
      key: 'spec', group: 'Character', label: `${b.elite} trained`, status: specDone,
      detail: st?.trainedOn?.length ? `Trained on ${st.trainedOn.join(', ')}` : 'Spend hero points on the elite specialization line, or tick it on the Unlocks tab',
    });
  }

  buildSlots(b).forEach(s => {
    const where = `${s.weapon} · set ${s.set + 1} ${s.hand === 'main' ? (isTwoHanded(s.weapon) ? '' : 'main hand') : 'off hand'}`.trim();
    let status, detail;
    if (!s.rule) { status = false; detail = `${b.profession} can't use this weapon here`; }
    else if (s.rule === 'yes') { status = true; detail = 'Core weapon'; }
    else if (s.rule === b.elite) { status = specDone; detail = `Comes with ${b.elite}`; }
    else if (s.rule === 'SotO') {
      status = achDone(ARSENAL_ACH) && (acc?.access ? owns(acc.access, SOTO[0]) : true);
      detail = 'Expanded Weapon Proficiency: finish Astral Ward Arsenal (Secrets of the Obscure)';
    } else if (s.rule === 'JW') {
      status = unlockState(ctx, goal, LOWLAND_SPEAR).done;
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

  (goal.unlocks || []).filter(u => u.kind === 'item').forEach(u => {
    const st = unlockState(ctx, goal, u);
    rows.push({
      key: `i${u.id}`, group: 'Food and utility', label: u.name, status: st.have == null ? null : st.done,
      detail: st.have == null ? `Keep ${st.need}. Connect your account to count them` : `${st.have} of ${st.need}`,
    });
  });
  return rows;
}

/** The weapons in a build as [{ set, hand, weapon, rule }], skipping empty slots. */
export function buildSlots(build) {
  return build.sets.slice(0, weaponSetCount(build.profession)).flatMap((set, i) => [
    set[0] && { set: i, hand: MAIN, weapon: set[0], rule: weaponRule(build.profession, set[0], MAIN) },
    set[1] && !isTwoHanded(set[0]) && { set: i, hand: OFF, weapon: set[1], rule: weaponRule(build.profession, set[1], OFF) },
  ].filter(Boolean));
}

/** What a set of weapons needs beyond the profession itself. */
export function weaponNeeds(build) {
  const slots = buildSlots(build);
  return {
    weaponmaster: slots.some(s => s.rule && !['yes', 'SotO', 'JW'].includes(s.rule) && s.rule !== build.elite),
    arsenal: slots.some(s => s.rule === 'SotO'),
    spear: slots.some(s => s.rule === 'JW'),
  };
}
