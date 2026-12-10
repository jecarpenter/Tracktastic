import type { CharacterSummary, Goal } from './model';

/**
 * Which character is the main, and which goals belong to which character. A goal with no character
 * is for the whole account. Saved by name, since that's how the API knows characters.
 */
export interface CharacterPrefs {
  main?: string;
  /** Goal id → character name. */
  goals?: Record<string, string>;
}

/** The character a goal is for, if it's been given one. */

/** The goals given to a character, in the order they're tracked. */
export const goalsFor = (goals: Goal[], prefs: CharacterPrefs, name: string): Goal[] =>
  goals.filter(g => prefs.goals?.[g.id] === name);

/** Gives a goal to a character, or back to the whole account with no name. */
export function assignGoal(prefs: CharacterPrefs, goalId: string, name: string | null): CharacterPrefs {
  const goals = { ...prefs.goals };
  if (name) goals[goalId] = name; else delete goals[goalId];
  return { ...prefs, goals };
}

/** The main first, then the rest by time played, most first. */
export function sortCharacters(chars: CharacterSummary[], main?: string): CharacterSummary[] {
  return [...chars].sort((a, b) => Number(b.name === main) - Number(a.name === main) || (b.age || 0) - (a.age || 0) || a.name.localeCompare(b.name));
}

/**
 * Whether a goal suits a character: a build for its profession, or an elite spec it can train.
 * Used to suggest goals for a character, never to limit what can be given to it.
 */
export function goalSuits(goal: Goal, char: CharacterSummary): boolean {
  if (goal.build) return goal.build.profession === char.profession;
  return !!goal.unlocks?.some(u => u.kind === 'spec' && u.profession === char.profession);
}

/** Time played, as the game rounds it: "523 hours", or minutes under an hour. */
export function playedLabel(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  if (hours >= 1) return `${hours.toLocaleString('en-US')} ${hours === 1 ? 'hour' : 'hours'}`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
}

/** Equipment slots as the Hero panel lays them out. */
export const GEAR_LAYOUT = {
  armor: ['Helm', 'Shoulders', 'Coat', 'Gloves', 'Leggings', 'Boots'],
  weapons: ['WeaponA1', 'WeaponA2', 'WeaponB1', 'WeaponB2'],
  trinkets: ['Backpack', 'Accessory1', 'Accessory2', 'Amulet', 'Ring1', 'Ring2'],
  aquatic: ['HelmAquatic', 'WeaponAquaticA', 'WeaponAquaticB'],
} as const;

const SLOT_LABELS: Record<string, string> = {
  WeaponA1: 'Main hand', WeaponA2: 'Off hand', WeaponB1: 'Main hand (2nd set)', WeaponB2: 'Off hand (2nd set)',
  Accessory1: 'Accessory', Accessory2: 'Accessory', Ring1: 'Ring', Ring2: 'Ring', Backpack: 'Back',
  HelmAquatic: 'Breather', WeaponAquaticA: 'Aquatic weapon', WeaponAquaticB: 'Aquatic weapon (2nd)', Coat: 'Chest', Leggings: 'Legs',
};
export const slotLabel = (slot: string) => SLOT_LABELS[slot] || slot;
