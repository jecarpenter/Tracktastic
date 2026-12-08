import { describe, expect, it } from 'vitest';
import { sourceAchievements, wikiPages } from './collections';
import type { Gw2Api } from './ports';

describe('wikiPages', () => {
  it('guesses the wiki page names for each kind of entry, most specific first', () => {
    expect(wikiPages('outfits', { id: 1, name: "Witch's Outfit" })).toEqual(["Witch's Outfit"]);
    expect(wikiPages('dyes', { id: 2, name: 'Abyss' })).toEqual(['Abyss Dye', 'Abyss']);
    expect(wikiPages('skiffs', { id: 3, name: 'Alchemic Power Skiff' })[0]).toBe('Alchemic Power Skiff Skin');
    expect(wikiPages('skiffs', { id: 4, name: 'Shrine Guardian' })).toContain('Shrine Guardian Skiff Skin');
    expect(wikiPages('mountSkins', { id: 5, name: 'Raptor', tag: 'Raptor' })).toEqual(['Raptor (mount skin)']);
    expect(wikiPages('titles', { id: 6, name: 'Traveler' })).toEqual([]);
  });
});

describe('sourceAchievements', () => {
  it('explains titles by the achievements that award them', async () => {
    const api = { getMany: async () => [{ id: 111, name: 'Traveler', requirement: 'Explore <c=@x>Tyria</c>.' }] } as unknown as Gw2Api;
    expect(await sourceAchievements(api, { id: 1, name: 'Traveler', achievements: [111] }))
      .toEqual([{ id: 111, name: 'Traveler', requirement: 'Explore Tyria.' }]);
    expect(await sourceAchievements(api, { id: 2, name: 'No source' })).toEqual([]);
  });
});
