import { humanize } from '@/domain/resets';

// Display names for the ids the daily and weekly endpoints use, where turning the id into words
// isn't enough.

const MAP_NAMES: Record<string, string> = {
  dragons_end: "Dragon's End",
  dragons_stand: "Dragon's Stand",
};

/** "auric_basin_heros_choice_chest" → "Auric Basin". */
export const heroChestName = (id: string) => {
  const map = id.replace(/_heros_choice_chest$/, '');
  return MAP_NAMES[map] || humanize(map);
};

/** Dungeon story paths are "<dungeon>_story"; the rest are named after their path. */
export const dungeonPathName = (id: string) => (id.endsWith('_story') ? 'Story' : humanize(id));
