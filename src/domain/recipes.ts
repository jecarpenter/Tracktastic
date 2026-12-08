import { COIN, unitPrice, type Price, type PriceMode } from './cost';

// How to get an item: buy it on the Trading Post, make it from one of its recipes, or (when neither
// works) earn it in game. Recipes come from crafting stations, the Mystic Forge and vendors.

/** ['i' item | 'c' wallet currency, id, quantity]. Coin is currency 1, in copper. */
export type Input = [kind: 'i' | 'c', id: number, qty: number];
export type RecipeOption =
  | [how: 'craft', out: number, inputs: Input[], recipeId: number, disciplines: string[], rating: number]
  | [how: 'forge', out: number, inputs: Input[]]
  | [how: 'vendor', out: number, inputs: Input[], vendor: string];

export interface RecipeBook {
  items: Record<number, string>;
  currencies: Record<number, string>;
  recipes: Record<number, RecipeOption[]>;
}

/** Buy it, use recipe option n, or get it some other way in game. */
export type Choice = 'buy' | 'earn' | number;

export interface PlanNode {
  kind: 'i' | 'c';
  id: number;
  /** How many this step asks for. */
  need: number;
  /** How many of those come out of the player's inventory. */
  have: number;
  choice: Choice;
  /** The choices that make sense here, for switching. */
  choices: Choice[];
  /** Times the chosen recipe runs. */
  runs: number;
  /** Copper this step costs, its ingredients included. */
  cost: number;
  children: PlanNode[];
}

interface Best { cost: number; clean: boolean; choice: Choice }

export interface PlanOptions {
  prices: Record<number, Price>;
  mode: PriceMode;
  /** Item id → how many the player holds; used up as the plan walks the tree. */
  owned?: Record<number, number> | null;
  /** The player's own picks, by item id. */
  overrides?: Record<number, Choice>;
}

/**
 * Works out how to get `qty` of an item. A tradable step takes the cheapest way that only costs gold
 * (buying, or a recipe whose whole tree is bought or crafted); any other step the cheapest way in gold,
 * leaving the currencies and earned items to the shopping list. A pick in `overrides` wins.
 */
export function planItem(book: RecipeBook, id: number, qty: number, opts: PlanOptions): PlanNode {
  return planItems(book, [[id, qty]], opts)[0];
}

/** Plans several items in turn, drawing on one inventory so nothing the player owns counts twice. */
export function planItems(book: RecipeBook, roots: [id: number, qty: number][], opts: PlanOptions): PlanNode[] {
  const { prices, mode, overrides = {} } = opts;
  const pool = new Map(Object.entries(opts.owned || {}).map(([k, v]) => [+k, v]));
  const memo = new Map<number, Best>();
  const priceOf = (itemId: number) => unitPrice(prices[itemId], mode);

  // A recipe that needs one of the items it is part of making goes round in circles
  const usable = (itemId: number, path: Set<number>) =>
    (book.recipes[itemId] || []).map((o, n) => [o, n] as const).filter(([o]) => o[2].every(([k, i]) => k === 'c' || !path.has(i)));

  const best = (itemId: number, path: Set<number>): Best => {
    if (memo.has(itemId)) return memo.get(itemId)!;
    const inner = new Set(path).add(itemId);
    const candidates: Best[] = [];
    if (priceOf(itemId)) candidates.push({ cost: priceOf(itemId), clean: true, choice: 'buy' });
    usable(itemId, inner).forEach(([[, out, inputs], n]) => {
      let cost = 0, clean = true;
      inputs.forEach(([k, i, q]) => {
        if (k === 'c') { if (i === COIN) cost += q; else clean = false; return; }
        const b = best(i, inner);
        cost += b.cost * q;
        clean &&= b.clean;
      });
      candidates.push({ cost: cost / out, clean, choice: n });
    });
    const pick = (list: Best[]) => list.reduce<Best | null>((a, b) => (!a || b.cost < a.cost ? b : a), null);
    // An item on the Trading Post can always be had for gold, so only a route that is all gold competes with
    // buying it. One you can't buy takes its cheapest route, currencies and all: paying 200 spirit shards beats
    // a long chain of gold-only vendor trades.
    const tradable = priceOf(itemId) > 0;
    const result = (tradable ? pick(candidates.filter(c => c.clean)) : pick(candidates)) || { cost: 0, clean: false, choice: 'earn' };
    // Remembered whatever the path: recipe loops are rare, and walking each subtree once keeps big trees fast
    memo.set(itemId, result);
    return result;
  };

  const expand = (kind: 'i' | 'c', itemId: number, need: number, path: Set<number>): PlanNode => {
    if (kind === 'c') {
      return { kind, id: itemId, need, have: 0, choice: 'earn', choices: [], runs: 0, cost: itemId === COIN ? need : 0, children: [] };
    }
    const inner = new Set(path).add(itemId);
    const options = usable(itemId, inner);
    // Earning it in game is only offered when there's no recipe and no price: no other way is known
    const ways: Choice[] = [...(priceOf(itemId) ? ['buy' as const] : []), ...options.map(([, n]) => n)];
    const choices: Choice[] = ways.length ? ways : ['earn'];
    const wanted = overrides[itemId];
    const choice = wanted !== undefined && choices.includes(wanted) ? wanted : best(itemId, path).choice;

    const have = Math.min(pool.get(itemId) || 0, need);
    if (have) pool.set(itemId, (pool.get(itemId) || 0) - have);
    const left = need - have;
    const node: PlanNode = { kind, id: itemId, need, have, choice, choices, runs: 0, cost: 0, children: [] };
    if (!left) return node;
    if (choice === 'buy') node.cost = left * priceOf(itemId);
    if (typeof choice === 'number') {
      const [, out, inputs] = book.recipes[itemId][choice];
      node.runs = Math.ceil(left / out);
      node.children = inputs.map(([k, i, q]) => expand(k, i, q * node.runs, inner));
      node.cost = node.children.reduce((s, c) => s + c.cost, 0);
    }
    return node;
  };

  return roots.map(([id, qty]) => expand('i', id, qty, new Set()));
}

export interface ShoppingLine { kind: 'i' | 'c'; id: number; qty: number; cost: number }
export interface CraftLine { id: number; runs: number; option: RecipeOption }
export interface ShoppingList {
  /** Bought on the Trading Post. */
  buy: ShoppingLine[];
  /** Wallet currencies the vendors and recipes ask for (coin included). */
  currencies: ShoppingLine[];
  /** Items with no recipe or price: drops, rewards and account-bound pieces. */
  earn: ShoppingLine[];
  /** Taken from the player's inventory. */
  used: ShoppingLine[];
  /** What to make, deepest steps first. */
  crafts: CraftLine[];
  total: number;
}

/** Sums one or more plans into what to buy, pay, earn and make. */
export function shoppingList(book: RecipeBook, plans: PlanNode | PlanNode[]): ShoppingList {
  const list = Array.isArray(plans) ? plans : [plans];
  const sums = { buy: new Map<number, ShoppingLine>(), currencies: new Map<number, ShoppingLine>(), earn: new Map<number, ShoppingLine>(), used: new Map<number, ShoppingLine>() };
  const crafts = new Map<string, CraftLine & { depth: number }>();
  const add = (into: Map<number, ShoppingLine>, kind: 'i' | 'c', id: number, qty: number, cost = 0) => {
    const line = into.get(id) || { kind, id, qty: 0, cost: 0 };
    line.qty += qty;
    line.cost += cost;
    into.set(id, line);
  };
  const walk = (n: PlanNode, depth: number) => {
    if (n.kind === 'c') { add(sums.currencies, 'c', n.id, n.need, n.cost); return; }
    if (n.have) add(sums.used, 'i', n.id, n.have);
    const left = n.need - n.have;
    if (!left) return;
    if (n.choice === 'buy') add(sums.buy, 'i', n.id, left, n.cost);
    else if (n.choice === 'earn') add(sums.earn, 'i', n.id, left);
    else {
      const key = `${n.id}:${n.choice}`;
      const line = crafts.get(key) || { id: n.id, runs: 0, option: book.recipes[n.id][n.choice], depth };
      line.runs += n.runs;
      line.depth = Math.max(line.depth, depth);
      crafts.set(key, line);
      n.children.forEach(c => walk(c, depth + 1));
    }
  };
  list.forEach(p => walk(p, 0));
  const byCost = (a: ShoppingLine, b: ShoppingLine) => b.cost - a.cost || b.qty - a.qty;
  return {
    buy: [...sums.buy.values()].sort(byCost),
    currencies: [...sums.currencies.values()].sort(byCost),
    earn: [...sums.earn.values()].sort(byCost),
    used: [...sums.used.values()].sort(byCost),
    crafts: [...crafts.values()].sort((a, b) => b.depth - a.depth).map(({ id, runs, option }) => ({ id, runs, option })),
    total: list.reduce((sum, p) => sum + p.cost, 0),
  };
}

/** Every item and currency id a plan for this item could touch, for loading prices and icons. */
export function recipeIds(book: RecipeBook, id: number): number[] {
  const seen = new Set<number>();
  const visit = (i: number) => {
    if (seen.has(i)) return;
    seen.add(i);
    (book.recipes[i] || []).forEach(o => o[2].forEach(([k, x]) => k === 'i' && visit(x)));
  };
  visit(id);
  return [...seen];
}
