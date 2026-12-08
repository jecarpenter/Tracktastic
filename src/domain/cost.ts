import type { Material } from './model';

// What finishing a goal would cost on the Trading Post.

/** Trading Post prices in copper: the highest buy order and the lowest sell listing. */
export interface Price { buy: number; sell: number }

/** Buying instantly pays the lowest listing; a buy order pays the highest order and waits for a seller. */
export type PriceMode = 'instant' | 'order';

/** The currency id of coin in the wallet; amounts are in copper. */
export const COIN = 1;

/** Price of one item, falling back to the other side when one side has nothing on it. 0 when unknown. */
export function unitPrice(p: Price | undefined, mode: PriceMode): number {
  if (!p) return 0;
  return mode === 'instant' ? p.sell || p.buy : p.buy || p.sell;
}

export interface CostLine { kind: Material[1]; id: number; missing: number }

export interface Cost {
  /** Copper for everything that has a price, coin included. */
  total: number;
  /** `${kind}:${id}` → copper for that line, for lines that have a price. */
  lines: Record<string, number>;
  /** Lines still missing that can't be bought on the Trading Post (account bound, currencies). */
  unpriced: string[];
}

/** The cost of buying what's still missing. Coin counts at face value; other currencies can't be bought. */
export function costToFinish(lines: CostLine[], prices: Record<number, Price>, mode: PriceMode): Cost {
  const out: Cost = { total: 0, lines: {}, unpriced: [] };
  lines.forEach(({ kind, id, missing }) => {
    if (missing <= 0) return;
    const key = `${kind}:${id}`;
    const each = kind === 'currency' ? (id === COIN ? 1 : 0) : unitPrice(prices[id], mode);
    if (!each) { out.unpriced.push(key); return; }
    out.lines[key] = each * missing;
    out.total += each * missing;
  });
  return out;
}
