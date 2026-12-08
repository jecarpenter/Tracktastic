// Where collection entries come from, as built by scripts/build-collection-sources.mjs:
// entry id → letters, v vendor (outside festivals), f festival, c crafting or Mystic Forge, a achievement.

export type SourceKind = 'vendor' | 'festival' | 'craft' | 'achievement';
export const SOURCE_KINDS: SourceKind[] = ['vendor', 'festival', 'craft', 'achievement'];
const LETTER: Record<SourceKind, string> = { vendor: 'v', festival: 'f', craft: 'c', achievement: 'a' };

export interface CollectionSources { skins: Record<number, string>; minis: Record<number, string> }

/** True when nothing is picked, or the entry comes from at least one of the picked sources. */
export function fromSources(flags: string | undefined, picked: SourceKind[]): boolean {
  return !picked.length || picked.some(k => (flags || '').includes(LETTER[k]));
}

export type SkinKind = 'all' | 'light' | 'medium' | 'heavy' | 'town' | 'weapon' | 'back';

/** Sorts a skin by the tag its catalog entry carries ("Heavy helm", "Greatsword", "Back"). */
export function skinKind(tag: string | undefined): Exclude<SkinKind, 'all'> {
  const first = (tag || '').split(' ')[0].toLowerCase();
  if (first === 'light' || first === 'medium' || first === 'heavy' || first === 'town') return first;
  return first === 'back' ? 'back' : 'weapon';
}
