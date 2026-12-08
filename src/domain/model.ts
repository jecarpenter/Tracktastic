// The shapes everything else agrees on. Pure types: no behaviour, no framework.

// ----- GW2 data, trimmed to the fields the rules read -----

export interface AchievementBit {
  type: 'Text' | 'Item' | 'Minipet' | 'Skin';
  id?: number;
  text?: string;
}

export interface AchievementDef {
  id: number;
  name: string;
  description?: string;
  requirement?: string;
  bits?: AchievementBit[];
  tiers?: { count: number; points: number }[];
  prerequisites?: number[];
  flags?: string[];
  rewards?: { type: string; id?: number; count?: number }[];
}

export interface AchievementProgress {
  id: number;
  done?: boolean;
  bits?: number[];
  current?: number;
  max?: number;
}

export type Defs = Record<number, AchievementDef>;

/** Display name of one collection step, keyed `${achievementId}:${bitIndex}`. */
export interface BitName { name: string; hint: string }
export type BitNames = Record<string, BitName>;

export interface Item {
  id: number;
  name: string;
  icon?: string;
  description?: string;
  type: string;
  rarity: string;
  vendor_value?: number;
  flags?: string[];
  default_skin?: number;
  details?: {
    type?: string;
    unlock_type?: string;
    color_id?: number;
    recipe_id?: number;
    minipet_id?: number;
    skins?: number[];
    description?: string;
  };
}

// ----- the player's account, as one sync saw it -----

export type WardrobeType =
  | 'gliders' | 'minis' | 'finishers' | 'outfits' | 'mountSkins' | 'novelties' | 'dyes'
  | 'mailCarriers' | 'jadebots' | 'skiffs' | 'titles' | 'skins';

/** One stack of an item and where it sits: a character name, Bank, Shared slots or Material storage. */
export interface Stack { id: number; count: number; where: string; binding: string; skin?: number }

/**
 * Gear a character has on, or keeps in one of its equipment templates. Items equipped from the
 * Legendary Armory are flagged, since the armory holds them rather than the character.
 */
export interface EquippedItem { id: number; character: string; slot: string; inTemplate?: boolean; fromArmory?: boolean }

export interface CharacterSummary {
  name: string;
  profession: string;
  level: number;
  crafting: { discipline: string; rating: number; active?: boolean }[];
}

export interface MasteryPoints { region: string; earned: number; spent: number }

/** One slot of a bag; null in a bag's slots means the slot is empty. */
export interface BagSlot { id: number; count: number; binding: string }
/** A bag, bank tab or the shared slots, in the game's slot order. `itemId` is the bag item itself. */
export interface Bag { label: string; itemId?: number; slots: (BagSlot | null)[] }

/** Sections the key can't see are null. */
export interface AccountSnapshot {
  /** The GW2 account name, e.g. "Name.1234". */
  name: string;
  /** The account's permanent id, the same for every API key; what synced data is saved under. */
  accountId?: string;
  missing: string[];
  syncedAt: Date;
  progress: Record<number, AchievementProgress> | null;
  wallet: Record<number, number> | null;
  /** Item id → total held across storage, bank, shared slots and bags. */
  owned: Record<number, number> | null;
  stacks: Stack[] | null;
  /** Place (character name, Bank, Shared slots) → its bags as laid out in game. */
  bags: Record<string, Bag[]> | null;
  /** Gear on each character, or in its equipment templates. */
  equipped: EquippedItem[] | null;
  armory: Set<number> | null;
  mounts: Set<string> | null;
  recipes: Set<number> | null;
  /** Elite spec training id → characters with it fully trained. */
  specs: Record<number, string[]> | null;
  access: Set<string> | null;
  characters: CharacterSummary[] | null;
  wardrobe: Partial<Record<WardrobeType, Set<number> | null>> | null;
  /** Mastery id → number of levels trained. */
  masteries: Record<number, number> | null;
  masteryPoints: Record<string, MasteryPoints> | null;
  /** Time-gated crafts made since the daily reset before `syncedAt`, by /v2/dailycrafting id. */
  dailyCrafted?: Set<string> | null;
}

// ----- goals -----

export interface GoalSection {
  title: string;
  achievements: number[];
  /** Added by dependency discovery rather than written by hand. */
  auto?: boolean;
  /** Why each achievement in an auto section is needed. */
  reasons?: Record<number, string[]>;
}

/** [id, name, detail, itemId that proves it's done] */
export type Step = [id: string, name: string, detail: string, itemId?: number];

/** [name, kind, id, need] */
export type Material = [name: string, kind: 'item' | 'currency', id: number, need: number];

export interface MasteryUnlock { kind: 'mastery'; id: number; name: string; levels: number }
export interface CraftUnlock { kind: 'craft'; discipline: string; rating: number; why?: string }
export interface SpecUnlock { kind: 'spec'; training: number; name: string; profession: string; icon?: string; weapons?: string[] }
export interface ConsumableRecipe { id: number; rating: number; disciplines: string[]; learned: boolean }
export interface ItemUnlock {
  kind: 'item';
  id: number;
  name: string;
  need: number;
  icon?: string;
  effect?: string;
  group?: string;
  recipe?: ConsumableRecipe;
}
export type Unlock = MasteryUnlock | CraftUnlock | SpecUnlock | ItemUnlock;

/** Weapon sets are [main hand, off hand]; '' is an empty slot. */
export interface BuildSpec { profession: string; elite: string | null; sets: [string, string][] }

export interface Goal {
  id: string;
  type?: 'featured' | 'custom';
  kind?: string;
  name: string;
  subtitle?: string;
  note?: string;
  itemId?: number;
  /** Items that come in several versions, such as one per armor weight. */
  itemIds?: number[];
  mountType?: string;
  /** Mastery region, for mastery goals. */
  region?: string;
  wardrobe?: WardrobeType;
  itemsTitle?: string;
  sections: GoalSection[];
  steps?: Step[];
  materials?: Material[];
  unlocks?: Unlock[];
  /** Achievement id → the bit indexes this goal wants (e.g. two relics out of a set). */
  only?: Record<number, number[]>;
  build?: BuildSpec | null;
  paused?: boolean;
  /** Waits the API can't see (collection timers, weekly limits), written from the wiki. */
  timeGates?: TimeGate[];
  /** When the player marked the goal complete (ISO date). Completed goals leave tracking for the Completed page. */
  completedAt?: string;
  /** Achievements whose definitions are needed to explain this goal, without being part of it. */
  lookupIds?: number[];
}

/** Something in a goal that only moves forward with time: a reset, a weekly limit, a timer. */
export interface TimeGate {
  text: string;
  /** The least time it adds, in days (a fraction for hours), when the wiki gives one. */
  days?: number;
}

/** How a goal is stored: featured ones by id, the player's own in full. */
export type TrackedEntry =
  | { id: string; type: 'featured'; paused?: boolean; completedAt?: string }
  | (Goal & { type: 'custom' });

// ----- progress -----

/** Ticks and numbers the player entered by hand, keyed as described in progress.ts. */
export type Manual = Record<string, number | boolean>;

export type Source = 'api' | 'manual' | '';

/** Everything the progress rules read. */
export interface ProgressContext {
  defs: Defs;
  account: AccountSnapshot | null;
  manual: Manual;
  defsLoaded?: boolean;
  /** How many entries each wardrobe collection has, when its catalog has been loaded. */
  wardrobeTotals?: Partial<Record<WardrobeType, number>>;
}

/** Item id → ids of the achievements that reward it. */
export type RewardIndex = Record<string, number[]>;
