import type { Price } from '@/domain/cost';
import type { Gw2Api } from './ports';

const FRESH = 5 * 60 * 1000;

interface RawPrice { id: number; buys?: { unit_price: number }; sells?: { unit_price: number } }

/**
 * Trading Post prices by item id, remembered for five minutes so pages that ask for the same
 * items don't ask the API again. Items that can't be traded are simply absent from the result.
 */
export function createPriceLoader(api: Gw2Api, now: () => number = Date.now) {
  const known = new Map<number, { at: number; price: Price | null }>();
  return async (ids: number[]): Promise<Record<number, Price>> => {
    const t = now();
    const stale = [...new Set(ids)].filter(id => !known.has(id) || t - known.get(id)!.at > FRESH);
    if (stale.length) {
      const list = await api.getMany<RawPrice>('/commerce/prices', stale);
      stale.forEach(id => known.set(id, { at: t, price: null }));
      list.forEach(p => known.set(p.id, { at: t, price: { buy: p.buys?.unit_price || 0, sell: p.sells?.unit_price || 0 } }));
    }
    const out: Record<number, Price> = {};
    ids.forEach(id => { const p = known.get(id)?.price; if (p) out[id] = p; });
    return out;
  };
}

export type PriceLoader = ReturnType<typeof createPriceLoader>;
