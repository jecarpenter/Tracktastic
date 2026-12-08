import { describe, expect, it, vi } from 'vitest';
import { createPriceLoader } from './prices';
import type { Gw2Api } from './ports';

describe('createPriceLoader', () => {
  it('asks only for prices it has not seen in five minutes and leaves untradeable items out', async () => {
    const getMany = vi.fn(async (_path: string, ids: (number | string)[]) => ids
      .filter(id => id !== 2)
      .map(id => ({ id, buys: { unit_price: 10 }, sells: { unit_price: 20 } })));
    const api = { getMany } as unknown as Gw2Api;
    let t = 0;
    const load = createPriceLoader(api, () => t);

    expect(await load([1, 2])).toEqual({ 1: { buy: 10, sell: 20 } });
    expect(await load([1, 2, 3])).toEqual({ 1: { buy: 10, sell: 20 }, 3: { buy: 10, sell: 20 } });
    expect(getMany.mock.calls.map(c => c[1])).toEqual([[1, 2], [3]]);

    t = 6 * 60 * 1000;
    await load([1]);
    expect(getMany.mock.calls.at(-1)![1]).toEqual([1]);
  });
});
