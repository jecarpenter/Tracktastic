import type { Goal, WardrobeType } from '@/domain/model';

// Wardrobe collections: what exists comes from /v2/<catalog>?ids=all, what the account has
// unlocked from /v2/account/<...> (the "unlocks" permission).

export interface WardrobeCollection {
  type: WardrobeType;
  /** Account endpoint listing the unlocked ids. */
  accountPath: string;
  /** Catalog endpoint listing every entry. */
  catalogPath: string;
  label: string;
  singular: string;
}

export const WARDROBE: WardrobeCollection[] = [
  { type: 'skins', accountPath: '/account/skins', catalogPath: '/skins', label: 'Armor & weapon skins', singular: 'armor, weapon or back skin' },
  { type: 'gliders', accountPath: '/account/gliders', catalogPath: '/gliders', label: 'Glider skins', singular: 'glider' },
  { type: 'minis', accountPath: '/account/minis', catalogPath: '/minis', label: 'Miniatures', singular: 'miniature' },
  { type: 'finishers', accountPath: '/account/finishers', catalogPath: '/finishers', label: 'Finishers', singular: 'finisher' },
  { type: 'outfits', accountPath: '/account/outfits', catalogPath: '/outfits', label: 'Outfits', singular: 'outfit' },
  { type: 'mountSkins', accountPath: '/account/mounts/skins', catalogPath: '/mounts/skins', label: 'Mount skins', singular: 'mount skin' },
  { type: 'novelties', accountPath: '/account/novelties', catalogPath: '/novelties', label: 'Novelties', singular: 'novelty' },
  { type: 'dyes', accountPath: '/account/dyes', catalogPath: '/colors', label: 'Dyes', singular: 'dye' },
  { type: 'mailCarriers', accountPath: '/account/mailcarriers', catalogPath: '/mailcarriers', label: 'Mail carriers', singular: 'mail carrier' },
  { type: 'jadebots', accountPath: '/account/jadebots', catalogPath: '/jadebots', label: 'Jade bot skins', singular: 'jade bot skin' },
  { type: 'skiffs', accountPath: '/account/skiffs', catalogPath: '/skiffs', label: 'Skiff skins', singular: 'skiff skin' },
  { type: 'titles', accountPath: '/account/titles', catalogPath: '/titles', label: 'Titles', singular: 'title' },
];

export const wardrobeCollection = (type: WardrobeType) => WARDROBE.find(w => w.type === type)!;

export const WARDROBE_GOALS: Goal[] = WARDROBE.map(({ type, label, singular }) => ({
  id: `wardrobe-${type.toLowerCase()}`,
  kind: 'Cosmetics',
  name: label,
  subtitle: `Wardrobe · every ${singular} in the game`,
  wardrobe: type,
  note: `Star the ${label.toLowerCase()} you're after to build a wishlist; the goal tracks those. With no wishlist it tracks the whole collection.`,
  sections: [],
}));
