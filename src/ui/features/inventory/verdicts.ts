import type { ChipProps } from '@mui/material';
import type { Verdict } from '@/domain/inventory';

/** How each piece of advice shows: its chip label and colour. */
export const VERDICT_META: Record<Verdict, { label: string; color: ChipProps['color'] }> = {
  goal: { label: 'Keep for a goal', color: 'success' },
  collection: { label: 'Keep for a collection', color: 'success' },
  unlock: { label: 'Use to unlock', color: 'info' },
  open: { label: 'Open it', color: 'info' },
  use: { label: 'Use it', color: 'info' },
  deposit: { label: 'Deposit', color: 'primary' },
  gear: { label: 'Gear', color: 'default' },
  stored: { label: 'In storage', color: 'default' },
  sell: { label: 'Sell', color: 'warning' },
  salvage: { label: 'Salvage', color: 'warning' },
  vendor: { label: 'Sell to a merchant', color: 'warning' },
  discard: { label: 'Safe to destroy', color: 'warning' },
  check: { label: 'Check first', color: 'default' },
};

/** In-game rarity border colours. */
export const RARITY: Record<string, string> = {
  Junk: '#9d9d9d', Basic: '#8a8a8a', Fine: '#62a4da', Masterwork: '#1a9306',
  Rare: '#e4b800', Exotic: '#ffa405', Ascended: '#fb3e8d', Legendary: '#7f3fbf',
};
