import type { Manual, ProgressContext, Source, WardrobeType } from './model';

// Wardrobe collections. Player picks are kept in the manual ticks:
// `w:<type>:<id>` marks a wishlist entry, `wo:<type>:<id>` an unlock ticked by hand.

export const wishKey = (type: WardrobeType, id: number) => `w:${type}:${id}`;
export const ownKey = (type: WardrobeType, id: number) => `wo:${type}:${id}`;

export function wishlist(manual: Manual, type: WardrobeType): number[] {
  const prefix = `w:${type}:`;
  return Object.keys(manual).filter(k => k.startsWith(prefix) && manual[k]).map(k => +k.slice(prefix.length));
}

export function wardrobeState({ account, manual }: ProgressContext, type: WardrobeType, id: number): Source {
  if (account?.wardrobe?.[type]?.has(id)) return 'api';
  return manual[ownKey(type, id)] ? 'manual' : '';
}

/** { have, total, wished } for a wardrobe goal; the wishlist wins when there is one. */
export function wardrobeSummary(ctx: ProgressContext, type: WardrobeType) {
  const wish = wishlist(ctx.manual, type);
  if (wish.length) return { have: wish.filter(id => wardrobeState(ctx, type, id)).length, total: wish.length, wished: true };
  const unlocked = ctx.account?.wardrobe?.[type];
  const manualCount = Object.keys(ctx.manual).filter(k => k.startsWith(`wo:${type}:`) && ctx.manual[k]).length;
  return { have: unlocked ? unlocked.size : manualCount, total: ctx.wardrobeTotals?.[type] || 0, wished: false };
}
