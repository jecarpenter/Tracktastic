import { describe, expect, it } from 'vitest';
import type { GearUnlock } from './model';
import { chosenSource, pieceCost, pieceKey, sellsStats, shoppingList, sourceKey, sourcesFor, type AscendedSource, tradingPostList } from './ascended';
import { account, ctx, goal } from './testFixtures';

const piece = (slot: string, type: string, stats = 'Celestial'): GearUnlock => ({ kind: 'gear', slot, type, rarity: 'Ascended', stats });
const fractals: AscendedSource = {
  n: 1, name: 'Fractals', vendor: 'BLING-9009', where: 'Mistlock', stats: 'any',
  cost: { small: [{ currency: 7, amount: 400 }, { mark: true, amount: 3 }], two: [{ currency: 7, amount: 800 }, { mark: true, amount: 3 }] },
};
const laurels: AscendedSource = { n: 20, name: 'Laurels', vendor: 'Laurel Merchant', where: 'Cities', stats: ["Berserker's"], cost: { Ring: [{ currency: 3, amount: 35 }] } };

describe('ascended sources', () => {
  it('prices pieces by their kind, with the right Grandmaster Mark', () => {
    expect([piece('Gloves', 'Gloves:Light'), piece('Coat', 'Coat:Heavy'), piece('WeaponA1', 'Greatsword'), piece('WeaponA2', 'Focus'), piece('Ring1', 'Ring')].map(pieceKey))
      .toEqual(['small', 'Coat', 'two', 'off', 'Ring']);
    expect(pieceCost(fractals, piece('Gloves', 'Gloves:Light'))).toEqual([{ currency: 7, amount: 400 }, { item: 80857, amount: 3 }]);
    expect(pieceCost(fractals, piece('WeaponA1', 'LongBow'))).toEqual([{ currency: 7, amount: 800 }, { item: 80746, amount: 3 }]);
  });

  it('only offers vendors that sell the piece, and flags stats they lack', () => {
    expect(sourcesFor([fractals, laurels], piece('Ring1', 'Ring'))).toEqual([laurels]);
    expect(sellsStats(laurels, 'Celestial')).toBe(false);
    expect(sellsStats(fractals, 'Celestial')).toBe(true);
  });

  it('remembers the pick, crafting otherwise when a recipe exists', () => {
    const g = goal({ id: 'g' });
    const gloves = piece('Gloves', 'Gloves:Light');
    expect(chosenSource(ctx(), g, gloves, [fractals], true)).toBe('craft');
    expect(chosenSource(ctx(), g, piece('Ring1', 'Ring'), [laurels], false)).toBeNull();
    expect(chosenSource(ctx({ manual: { [sourceKey(g, gloves)]: 1 } }), g, gloves, [fractals], true)).toBe(fractals);
  });

  it('adds up what the picks cost against the wallet and storage', () => {
    const c = ctx({ account: account({ wallet: { 7: 500 }, owned: { 80857: 2 } }) });
    const cost = pieceCost(fractals, piece('Gloves', 'Gloves:Light'));
    expect(shoppingList(c, [{ u: piece('Gloves', 'Gloves:Light'), label: 'gloves', cost }, { u: piece('Boots', 'Boots:Light'), label: 'boots', cost }]))
      .toEqual([
        { kind: 'currency', id: 7, need: 800, have: 500, for: ['gloves', 'boots'] },
        { kind: 'item', id: 80857, need: 6, have: 2, for: ['gloves', 'boots'] },
      ]);
  });
});

describe('tradingPostList', () => {
  it('breaks crafts the Trading Post does not sell into what it does, using storage first', () => {
    // 1 untraded insignia (recipe: 3 patches + 5 dark matter + 1 karma-ish currency); patches are traded
    const traded: Record<number, boolean> = { 10: false, 20: true, 30: false, 40: true, 50: false };
    const recipes: Record<number, { makes: number; ingredients: { id: number; count: number; currency?: boolean }[] } | null> = {
      10: { makes: 1, ingredients: [{ id: 20, count: 3 }, { id: 30, count: 5 }, { id: 2, count: 100, currency: true }] },
      30: null, // dark matter: salvaged, not crafted
      50: { makes: 5, ingredients: [{ id: 40, count: 2 }] },
    };
    const lines = [
      { kind: 'item' as const, id: 10, need: 2, have: 0, for: ['gloves'] },
      { kind: 'item' as const, id: 50, need: 6, have: 1, for: ['boots'] },
      { kind: 'currency' as const, id: 3, need: 10, have: 4, for: ['ring'] },
    ];
    const out = tradingPostList(lines, { owned: { 20: 1, 30: 20, 50: 1 }, wallet: { 2: 50, 3: 4 } }, id => traded[id], id => recipes[id]);
    expect(out.buy).toEqual([
      { kind: 'item', id: 20, need: 6, have: 1, for: ['gloves'] },
      { kind: 'item', id: 40, need: 2, have: 0, for: ['boots'] },
    ]);
    // Laurels, karma, and dark matter (already in storage, kept so it reads as collected)
    expect(out.other.map(l => [l.id, l.need, l.have])).toEqual([[3, 10, 4], [2, 200, 50], [30, 10, 20]]);
    expect(out.unknown).toEqual([]);
    expect(tradingPostList(lines, null, () => undefined, () => undefined).unknown).toEqual([10, 50]);
  });
});
