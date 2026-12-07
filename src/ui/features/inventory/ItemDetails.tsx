import { useState } from 'react';
import { Box, Button, Chip, Stack, Typography } from '@mui/material';
import type { Item } from '@/domain/model';
import type { InventoryRow } from '@/domain/inventory';
import { useServices } from '../../services';
import { WikiButton } from '../../shared/common';
import { RARITY, VERDICT_META } from './verdicts';

/** An item's icon with its rarity border and stack count, as the game draws it. */
export function ItemIcon({ item, count, size = 40 }: { item?: Item; count?: number; size?: number }) {
  return (
    <Box sx={{ position: 'relative', flex: 'none', width: size, height: size }}>
      {item?.icon && (
        <Box component="img" src={item.icon} alt="" loading="lazy" draggable={false}
          sx={{ width: '100%', height: '100%', borderRadius: 0.5, border: 2, borderColor: RARITY[item.rarity] || 'divider', display: 'block' }} />
      )}
      {count != null && count > 1 && (
        <Box sx={{
          position: 'absolute', right: 3, top: 1, fontSize: 11, fontWeight: 700, lineHeight: 1.2, color: '#fff',
          textShadow: '0 0 3px #000, 0 0 2px #000, 0 0 1px #000',
        }}>
          {count}
        </Box>
      )}
    </Box>
  );
}

export function VerdictChip({ row }: { row: InventoryRow }) {
  const meta = VERDICT_META[row.verdict];
  return <Chip size="small" label={meta.label} color={meta.color} variant={meta.color === 'default' ? 'outlined' : 'filled'} sx={{ flex: 'none' }} />;
}

export function typeLabel(item: Item) {
  const sub = item.details?.type;
  const names: Record<string, string> = { CraftingMaterial: 'crafting material', UpgradeComponent: 'upgrade', MiniPet: 'miniature', Gathering: 'gathering tool' };
  const t = names[item.type] || item.type.toLowerCase();
  return sub && sub !== 'Default' && sub !== 'Generic' ? `${t} (${sub.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()})` : t;
}

export const whereLabel = (row: InventoryRow) => {
  const places = Object.entries(row.where);
  return places.map(([w, n]) => (places.length > 1 ? `${w} ×${n}` : w)).join(' · ');
};

/** What shows when hovering a bag slot: what the item is and what to do with it. */
export function ItemTooltip({ row }: { row: InventoryRow }) {
  return (
    <Box>
      <Stack direction="row" sx={{ gap: 1, alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <Typography sx={{ fontWeight: 700, color: RARITY[row.item.rarity] }}>{row.item.name}</Typography>
        <VerdictChip row={row} />
      </Stack>
      <Typography variant="caption" color="text.secondary" component="div">
        {row.item.rarity} {typeLabel(row.item)} · {row.count} on the account
      </Typography>
      {row.reasons.map((r, i) => (
        <Typography key={r} variant="body2" sx={{ mt: 0.75, ...(i > 0 && { color: 'text.secondary' }) }}>{r}</Typography>
      ))}
      <Typography variant="caption" color="text.disabled" component="div" sx={{ mt: 1 }}>Click for recipes and the wiki</Typography>
    </Box>
  );
}

/** The full advice for one item: every reason, its description and a recipe lookup. */
export function ItemDetails({ row, skipFirst }: { row: InventoryRow; skipFirst?: boolean }) {
  return (
    <>
      {row.reasons.slice(skipFirst ? 1 : 0).map(r => <Typography key={r} variant="body2" sx={{ mb: 0.5 }}>{r}</Typography>)}
      {row.description && <Typography variant="body2" color="text.secondary" sx={{ mt: 1, fontStyle: 'italic' }}>{row.description}</Typography>}
      {row.bound.has('Character') && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Soulbound: only that character can use it.</Typography>}
      <Recipes id={row.item.id} name={row.item.name} />
    </>
  );
}

type RecipeState = null | 'loading' | { error: string } | { total: number; names: string[] };

function Recipes({ id, name }: { id: number; name: string }) {
  const { recipesUsing } = useServices();
  const [state, setState] = useState<RecipeState>(null);
  const look = () => {
    setState('loading');
    recipesUsing(id).then(setState).catch((err: Error) => setState({ error: err.message }));
  };
  return (
    <Box sx={{ mt: 1.5 }}>
      <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
        <Button size="small" variant="outlined" onClick={look} disabled={state === 'loading'} sx={{ py: 0.25 }}>
          What is it crafted into?
        </Button>
        <WikiButton name={name} />
      </Stack>
      {state === 'loading' && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Searching recipes…</Typography>}
      {state && typeof state === 'object' && 'error' in state && (
        <Typography variant="body2" color="error" sx={{ mt: 1 }}>{state.error}</Typography>
      )}
      {state && typeof state === 'object' && 'names' in state && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {state.total === 0
            ? 'No crafting recipe uses it. Mystic Forge recipes aren\'t in the API, so check the wiki too.'
            : `Used in ${state.total} crafting recipe${state.total > 1 ? 's' : ''}: ${state.names.slice(0, 12).join(', ')}${state.names.length > 12 || state.total > 50 ? ', and more' : ''}.`}
        </Typography>
      )}
    </Box>
  );
}
