import type { GearRarity } from './model';

/**
 * Which gear exists for each slot and stat combination, made by scripts/build-gear-index.mjs.
 * Slots are keyed as in GearUnlock.type: "Helm:Heavy", "Greatsword", "Ring", "Back".
 */
export interface GearIndex {
  /** itemstats id → stat combination name. */
  stats: Record<string, string>;
  /** slot → rarity → stats name → the item to get. */
  pick: Record<string, Partial<Record<Exclude<GearRarity, 'Legendary'>, Record<string, number>>>>;
  /** slot → every legendary that fits it. */
  legendary: Record<string, number[]>;
  runes: [id: number, name: string][];
  sigils: [id: number, name: string][];
}

/** The stat combinations on offer for a set of slots at a rarity, most widely available first. */
export function statOptions(index: GearIndex, types: string[], rarity: Exclude<GearRarity, 'Legendary'> = 'Ascended'): string[] {
  const count = new Map<string, number>();
  types.forEach(t => Object.keys(index.pick[t]?.[rarity] || {}).forEach(s => count.set(s, (count.get(s) || 0) + 1)));
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([s]) => s);
}

/** The item to get for a slot, rarity and stats, if the game has one. */
export const gearPick = (index: GearIndex, type: string, rarity: GearRarity, stats?: string): number | undefined =>
  rarity === 'Legendary' || !stats ? undefined : index.pick[type]?.[rarity]?.[stats];
