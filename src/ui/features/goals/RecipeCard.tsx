import { useState } from 'react';
import { Avatar, Box, Button, Chip, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import UnfoldLessIcon from '@mui/icons-material/UnfoldLess';
import CheckIcon from '@mui/icons-material/Check';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import type { AccountSnapshot, Item } from '@/domain/model';
import { coins } from '@/domain/inventory';
import type { CraftInfo } from '@/application/gameInfo';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { RARITY } from '../inventory/verdicts';

/** The characters who can make a recipe now: the discipline at the rating or above. */
export function crafters(account: AccountSnapshot | null | undefined, recipe: CraftInfo): string[] {
  return (account?.characters || []).filter(c => c.crafting?.some(d => recipe.disciplines.includes(d.discipline) && d.rating >= recipe.rating)).map(c => c.name);
}

/** Marks something the Trading Post doesn't sell, so it has to be crafted or earned. */
function NotTradedChip() {
  return (
    <Tooltip title="It can't be bought on the Trading Post: craft it or get it in game">
      <Chip size="small" variant="outlined" color="warning" label="Not on Trading Post" sx={{ height: 20, fontSize: 11, flex: 'none' }} />
    </Tooltip>
  );
}

/** "Armorsmith 500", green with a tick when one of the account's characters can craft it. */
export function DisciplineChip({ recipe, account, plain }: { recipe: CraftInfo; account?: AccountSnapshot | null; plain?: boolean }) {
  const who = crafters(account, recipe);
  const can = who.length > 0;
  return (
    <Tooltip title={can ? `${who.join(', ')} can craft it` : account?.characters ? `None of your characters has ${recipe.disciplines.join(' or ')} at ${recipe.rating} yet` : ''}>
      <Chip size="small" variant="outlined" color={can ? 'success' : 'default'} icon={can ? <CheckIcon /> : undefined}
        label={`${recipe.disciplines.join(' / ')} ${recipe.rating}`} sx={{ height: 22, fontSize: 12, ...(plain && { border: 0, '& .MuiChip-label': { pr: 0 } }) }} />
    </Tooltip>
  );
}

/**
 * What a craft takes, laid out as a card: who can make it, whether the recipe sheet is needed, and
 * each ingredient with what you have and what it costs. Craftable ingredients open into their own card.
 */
export default function RecipeCard({ recipe, account, times = 1, depth = 0, expandAll: given }: {
  recipe: CraftInfo; account?: AccountSnapshot | null; times?: number; depth?: number;
  /**
   * Opens every crafted ingredient below. Nested cards get it from the card above; a caller that passes it
   * has its own Expand all button, and the card shows one of its own only when it isn't given.
   */
  expandAll?: boolean;
}) {
  const [own, setOwn] = useState(false);
  const expandAll = given ?? own;
  const { loadItems, loadPrices } = useServices();
  const ids = recipe.ingredients.filter(i => !i.currency).map(i => i.id);
  const { data: items } = useLoad(() => loadItems(ids), [ids.join()]);
  const { data: prices } = useLoad(() => loadPrices(ids), [ids.join()]);
  const crafts = Math.ceil(times / recipe.makes);
  const learned = account?.recipes ? account.recipes.has(recipe.id) : null;
  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, bgcolor: depth ? 'transparent' : 'action.hover', p: 1.25, mt: 1 }}>
      <Stack direction="row" sx={{ gap: 0.75, alignItems: 'center', flexWrap: 'wrap', mb: 0.75 }}>
        <DisciplineChip recipe={recipe} account={account} />
        {recipe.sheet && (
          <Chip size="small" variant="outlined" color={learned ? 'success' : 'warning'} icon={learned ? <CheckIcon /> : undefined}
            label={learned ? 'Recipe learned' : learned === false ? 'Recipe sheet needed' : 'Learned from a recipe sheet'} sx={{ height: 22, fontSize: 12 }} />
        )}
        {crafts > 1 && <Typography variant="caption" color="text.secondary">Craft {crafts} times</Typography>}
        {given === undefined && (
          <Button size="small" onClick={() => setOwn(o => !o)} startIcon={own ? <UnfoldLessIcon /> : <UnfoldMoreIcon />}
            sx={{ ml: 'auto', py: 0, minHeight: 0 }}>
            {own ? 'Collapse all' : 'Expand all'}
          </Button>
        )}
      </Stack>
      <Stack sx={{ gap: 0.25 }}>
        {recipe.ingredients.map(ing => (
          <Ingredient key={ing.id} id={ing.id} count={ing.count * crafts} currency={ing.currency}
            item={items?.[ing.id]} price={prices?.[ing.id]?.sell} traded={prices ? !!prices[ing.id] : undefined}
            have={account?.owned?.[ing.id]} account={account} depth={depth} expandAll={expandAll} />
        ))}
      </Stack>
    </Box>
  );
}

function Ingredient({ id, count, currency, item, price, traded, have, account, depth, expandAll }: {
  id: number; count: number; currency?: boolean; item?: Item; price?: number; traded?: boolean; have?: number; account?: AccountSnapshot | null; depth: number;
  expandAll: boolean;
}) {
  // null follows Expand all; a click here overrides it until Expand all is toggled again
  const [choice, setChoice] = useState<boolean | null>(null);
  const [seen, setSeen] = useState(expandAll);
  if (seen !== expandAll) { setSeen(expandAll); setChoice(null); }
  const canOpen = depth < 3 && !currency;
  const enough = have != null && have >= count;
  // Expand all skips what you already have enough of
  const auto = expandAll && !enough;
  const lookUp = canOpen && (choice ?? auto);
  // Whether it's craftable is only asked for once it's opened, to keep the requests down
  const sub = useRecipe(id, !lookUp);
  // Expand all opens only what's crafted; things that drop or are bought stay closed
  const open = choice ?? (auto && !!sub);
  const setOpen = (f: (o: boolean) => boolean) => setChoice(f(open));
  return (
    <Box>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1, minHeight: 30 }}>
        {item?.icon
          ? <Avatar src={item.icon} alt="" variant="rounded" sx={{ width: 24, height: 24, border: 1, borderColor: RARITY[item.rarity] || 'divider' }} />
          : <Box sx={{ width: 24, flex: 'none' }} />}
        <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }} noWrap>
          <Box component="span" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{count.toLocaleString()} ×</Box>{' '}
          {currency ? 'currency' : item?.name || `Item ${id}`}
        </Typography>
        {have != null && (
          <Typography variant="caption" sx={{ color: enough ? 'success.main' : 'text.secondary', fontVariantNumeric: 'tabular-nums', flex: 'none' }}>
            have {have.toLocaleString()}
          </Typography>
        )}
        {price != null && !enough && (
          <Tooltip title="Trading Post, lowest listing, for what you still need">
            <Typography variant="caption" color="text.secondary" sx={{ flex: 'none', minWidth: 64, textAlign: 'right' }}>
              {coins(price * Math.max(count - (have || 0), 0))}
            </Typography>
          </Tooltip>
        )}
        {traded === false && !currency && !enough && <NotTradedChip />}
        {canOpen && (auto && choice == null && sub === null ? <Box sx={{ width: 30, flex: 'none' }} /> : (
          <Tooltip title={open ? 'Hide' : 'How to make it'}>
            <IconButton size="small" onClick={() => setOpen(o => !o)} aria-label={`How to make ${item?.name || 'it'}`}>
              {open ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
        ))}
      </Stack>
      {open && (
        <Box sx={{ pl: 4 }}>
          <SubRecipe recipe={sub} account={account} times={count} depth={depth + 1} expandAll={expandAll} />
        </Box>
      )}
    </Box>
  );
}

/** An item's recipe, looked up once there's an id (and `skip` isn't set): undefined while looking, null when it isn't crafted. */
export function useRecipe(itemId: number | undefined, skip = false): CraftInfo | null | undefined {
  const { gameInfo } = useServices();
  const { data } = useLoad(itemId && !skip ? () => gameInfo.craftInfo(itemId).then(r => ({ r })) : null, [itemId, skip]);
  return data ? data.r : undefined;
}

/** What opening an ingredient shows: its recipe, or why there isn't one. */
export function SubRecipe({ recipe, ...card }: { recipe: CraftInfo | null | undefined } & Omit<Parameters<typeof RecipeCard>[0], 'recipe'>) {
  if (recipe === undefined) return <Typography variant="caption" color="text.secondary">Looking it up…</Typography>;
  if (recipe) return <RecipeCard recipe={recipe} {...card} />;
  return <Typography variant="caption" color="text.secondary" component="div" sx={{ py: 0.5 }}>Not crafted: it drops, or comes from a vendor or the Trading Post.</Typography>;
}
