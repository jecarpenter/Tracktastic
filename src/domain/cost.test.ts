import { describe, expect, it } from 'vitest';
import { costToFinish, unitPrice } from './cost';

describe('unitPrice', () => {
  it('pays the listing to buy instantly and the order price otherwise, falling back when a side is empty', () => {
    expect(unitPrice({ buy: 90, sell: 100 }, 'instant')).toBe(100);
    expect(unitPrice({ buy: 90, sell: 100 }, 'order')).toBe(90);
    expect(unitPrice({ buy: 0, sell: 100 }, 'order')).toBe(100);
    expect(unitPrice(undefined, 'instant')).toBe(0);
  });
});

describe('costToFinish', () => {
  const prices = { 10: { buy: 90, sell: 100 } };

  it('prices what is missing, counts coin at face value and lists what cannot be bought', () => {
    const cost = costToFinish([
      { kind: 'item', id: 10, missing: 3 },
      { kind: 'item', id: 11, missing: 2 },
      { kind: 'currency', id: 1, missing: 5000 },
      { kind: 'currency', id: 23, missing: 100 },
      { kind: 'item', id: 10, missing: 0 },
    ], prices, 'instant');
    expect(cost.total).toBe(300 + 5000);
    expect(cost.lines).toEqual({ 'item:10': 300, 'currency:1': 5000 });
    expect(cost.unpriced).toEqual(['item:11', 'currency:23']);
  });
});
