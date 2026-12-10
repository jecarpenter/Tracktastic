import { Fragment, useMemo, useState, type ReactNode } from 'react';
import {
  Alert, Avatar, Box, Button, FormControlLabel, alpha, type Theme, IconButton, LinearProgress, Link, MenuItem, Paper, Skeleton, Stack, Switch, Table,
  TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import UnfoldLessIcon from '@mui/icons-material/UnfoldLess';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import ClockIcon from '@mui/icons-material/ScheduleOutlined';
import type { AccountSnapshot, Goal, Item, ProgressContext } from '@/domain/model';
import { dailyCraftDays, dailyCrafts, madeToday, type DailyCraft } from '@/domain/dailyCrafts';
import { howLong } from '@/domain/resets';
import { DAILY_CRAFTS } from '@/content/timeGates';
import type { PriceMode } from '@/domain/cost';
import { COIN } from '@/domain/cost';
import { coins } from '@/domain/inventory';
import {
  planItems, recipeIds, shoppingList, type Choice, type PlanNode, type RecipeBook, type RecipeOption, type ShoppingLine,
} from '@/domain/recipes';
import { wikiUrl } from '@/domain/text';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { useStoredState } from '../../hooks/useStoredState';
import type { FocusRequest } from '../../shared/focusHighlight';

const fmt = (n: number) => n.toLocaleString();
const sectionSx = { bgcolor: 'action.hover', fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 } as const;

/** The item a goal makes, when the recipe data knows how to make it. */
export function goalRecipeItem(goal: Goal): number | undefined {
  return goal.itemId ?? goal.itemIds?.[0];
}

/**
 * The shopping list for some goals, with the player's price and route choices: shared by the recipe
 * view and the goal's plan. Everything is null until the recipe data and prices have loaded.
 */
export function useShoppingPlan(goals: Goal[], ctx: ProgressContext) {
  const { loadRecipeBook, loadPrices, loadItems, achievementSources } = useServices();
  const [mode, setMode] = useStoredState<PriceMode>('priceMode', 'instant');
  const [useOwned, setUseOwned] = useStoredState('recipeUseOwned', true);
  const [overrides, setOverrides] = useStoredState<Record<number, Choice>>('recipeChoices', {});

  // Nothing to plan (say a mount): skip the recipe data download
  const { data: book, error: bookError } = useLoad(goals.length ? () => loadRecipeBook() : null, [goals.length > 0]);
  // Goals whose item the recipe data can make, in the order given
  const roots = useMemo(() => (book ? [...new Set(goals.map(goalRecipeItem))].filter((id): id is number => !!id && !!book.recipes[id]) : []), [book, goals]);
  const ids = useMemo(() => (book ? [...new Set(roots.flatMap(id => recipeIds(book, id)))] : null), [book, roots]);
  const key = ids?.join(',') ?? '';
  const { data: prices, error: priceError } = useLoad(ids ? () => loadPrices(ids) : null, [key]);
  const { data: items } = useLoad(ids ? () => loadItems(ids) : null, [key]);
  const { data: earned } = useLoad(ids ? () => achievementSources(ids) : null, [key]);

  const owned = ctx.account?.owned ?? null;
  const plans = useMemo(() => (book && prices
    ? planItems(book, roots.map(id => [id, 1]), { prices, mode, owned: useOwned ? owned : null, overrides })
    : null), [book, prices, roots, mode, useOwned, owned, overrides]);
  const list = useMemo(() => (book && plans ? shoppingList(book, plans) : null), [book, plans]);
  const daily = useMemo(() => (list ? dailyCrafts(list, DAILY_CRAFTS, ctx.account) : []), [list, ctx.account]);
  return {
    book, bookError, priceError, roots, items, earned, owned, plans, list, daily,
    mode, setMode, useOwned, setUseOwned, overrides, setOverrides,
  };
}

/** How to make what the goals make, as a shopping list or a recipe tree. */
/** `focusItem` (keyed `i:<item id>`) opens the recipe tree at that item, for the page to point it out. */
export default function RecipePlanner({ goals, ctx, focusItem }: { goals: Goal[]; ctx: ProgressContext; focusItem?: FocusRequest }) {
  const {
    book, bookError, priceError, roots, items, earned, owned, plans, list, daily,
    mode, setMode, useOwned, setUseOwned, overrides, setOverrides,
  } = useShoppingPlan(goals, ctx);
  const [view, setView] = useStoredState<'list' | 'tree'>('recipeView', 'list');
  // Pointing at an item shows the tree, where its recipe is
  const [seenFocus, setSeenFocus] = useState<FocusRequest>();
  if (focusItem !== seenFocus) {
    setSeenFocus(focusItem);
    if (focusItem) setView('tree');
  }

  if (bookError || priceError) return <Alert severity="warning" sx={{ mt: 2 }}>Couldn't load the recipe: {bookError || priceError}</Alert>;
  if (book && !roots.length) return <Typography color="text.secondary" sx={{ mt: 2 }}>There's no recipe on file for this yet.</Typography>;
  if (!book || !plans || !list) return <Box sx={{ mt: 2 }}>{[0, 1, 2].map(i => <Skeleton key={i} variant="rounded" height={40} sx={{ mb: 1 }} />)}</Box>;

  const names: Names = {
    item: (id: number) => book.items[id] || items?.[id]?.name || `Item ${id}`,
    currency: (id: number) => book.currencies[id] || `Currency ${id}`,
    earned: (id: number) => earned?.[id],
  };
  const pick = (id: number, choice: Choice) => setOverrides(o => ({ ...o, [id]: choice }));
  const changed = Object.keys(overrides).length > 0;
  const coin = list.currencies.find(c => c.id === COIN)?.qty ?? 0;
  const tp = list.buy.reduce((s, l) => s + l.cost, 0);

  return (
    <Box sx={{ mt: 2 }}>
      <Typography color="text.secondary" sx={{ mb: 1 }}>
        {plans.every(p => p.need === p.have) ? (plans.length > 1 ? 'You already have all of these.' : 'You already have this.')
          : <>About <Box component="b" sx={{ color: 'text.primary' }}>{coins(list.total)}</Box> in gold
            {coin > 0 && <> ({coins(tp)} on the Trading Post, {coins(coin)} to vendors and recipes)</>}
            {list.currencies.length > (coin ? 1 : 0) && ', plus the currencies below'}
            {list.earn.length > 0 && `, and ${list.earn.length} ${list.earn.length === 1 ? 'thing' : 'things'} to get in game`}.</>}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        Each step starts on the cheapest way in gold (for anything on the Trading Post, the cheapest that costs only
        gold). Open the recipe tree to switch any step between buying, crafting, the Mystic Forge and vendors.
        {changed && <> <Link component="button" variant="body2" onClick={() => setOverrides({})}>Undo my changes</Link></>}
      </Typography>

      {daily.length > 0 && <DailyCraftsBox daily={daily} names={names} />}

      <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 1.5 }}>
        <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v) => v && setView(v)} aria-label="View">
          <ToggleButton value="list">Shopping list</ToggleButton>
          <ToggleButton value="tree">Recipe tree</ToggleButton>
        </ToggleButtonGroup>
        <ToggleButtonGroup size="small" exclusive value={mode} onChange={(_, v: PriceMode | null) => v && setMode(v)} aria-label="Price">
          <ToggleButton value="instant" title="Pay the lowest listing and get it now">Buy now</ToggleButton>
          <ToggleButton value="order" title="Place buy orders at the highest current order and wait">Buy orders</ToggleButton>
        </ToggleButtonGroup>
        {owned && (
          <FormControlLabel sx={{ ml: 0.5 }} control={<Switch size="small" checked={useOwned} onChange={e => setUseOwned(e.target.checked)} />}
            label={<Typography variant="body2">Use what I have</Typography>} />
        )}
      </Stack>

      {view === 'tree'
        ? <RecipeTree plans={plans} book={book} items={items} names={names} onPick={pick} account={ctx.account} focusItem={focusItem} />
          : <Shopping list={list} items={items} names={names} wallet={ctx.account?.wallet ?? null} account={ctx.account} />}
    </Box>
  );
}

type Names = { item: (id: number) => string; currency: (id: number) => string; earned: (id: number) => string[] | undefined };

/** How an item with no recipe or price is had: the achievement that rewards it, when one does. */
const earnLabel = (id: number, names: Names) => {
  const from = names.earned(id);
  return from?.length ? `Achievement reward: ${from.join(' or ')}` : 'Get it in game';
};

/** Once-a-day materials in the plan: how many of each, whether today's is made, and the fewest days they take. */
function DailyCraftsBox({ daily, names }: { daily: DailyCraft[]; names: Names }) {
  const days = dailyCraftDays(daily);
  return (
    <Alert severity="info" icon={<ClockIcon />} sx={{ mb: 1.5 }}>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>
        Daily crafts: at least {howLong(days)}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.75 }}>
        Each account can make these once a day (reset at 00:00 UTC), so they set the pace unless you buy them instead.
      </Typography>
      <Stack component="ul" sx={{ m: 0, pl: 2.5, gap: 0.25 }}>
        {daily.map(c => (
          <Typography component="li" variant="body2" key={c.id}>
            {names.item(c.id)}: {fmt(c.left)} more, one a day
            {c.madeToday != null && <Box component="span" sx={{ ml: 1, fontWeight: 700, color: c.madeToday ? 'success.main' : 'warning.main' }}>
              {c.madeToday ? '· made today' : '· ready to craft today'}
            </Box>}
          </Typography>
        ))}
      </Stack>
    </Alert>
  );
}

/** A clock on a once-a-day material, saying whether today's is made when the account tells us. */
function DailyTag({ id, account }: { id: number; account: AccountSnapshot | null }) {
  const code = DAILY_CRAFTS[id];
  if (!code) return null;
  const made = madeToday(account, code);
  const title = made == null ? 'Time-gated: each account can make one a day'
    : made ? 'Time-gated: today\'s is made; the next one after the daily reset' : 'Time-gated: you can make today\'s one now';
  return (
    <Tooltip title={title}>
      <ClockIcon aria-label={title} sx={{ fontSize: 16, flex: 'none', color: made ? 'success.main' : made === false ? 'warning.main' : 'text.secondary' }} />
    </Tooltip>
  );
}

function ItemName({ id, kind = 'i', items, names, bold }: { id: number; kind?: 'i' | 'c'; items: Record<number, Item> | null; names: Names; bold?: boolean }) {
  if (kind === 'c') return <span>{names.currency(id)}</span>;
  const name = names.item(id);
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1, minWidth: 0 }}>
      <Avatar variant="rounded" src={items?.[id]?.icon} alt="" sx={{ width: 24, height: 24, flex: 'none' }} />
      <Link href={wikiUrl(name)} target="_blank" rel="noopener" title={name} sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: bold ? 700 : undefined }}>{name}</Link>
    </Stack>
  );
}

// A step the player already has everything for gets the same green as an unlocked collection entry. Doubled
// up to outrank the theme's own row colours.
const doneRowSx = (theme: Theme) => ({
  '&&': {
    backgroundImage: `linear-gradient(${alpha(theme.palette.success.main, 0.3)}, ${alpha(theme.palette.success.main, 0.18)})`,
    boxShadow: `inset 3px 0 ${theme.palette.success.main}`,
  },
});

// A step made from ingredients heads its block: a lighter band and a line above, so each recipe's
// ingredients read as one group under it
const recipeRowSx = (theme: Theme) => ({
  '&&': {
    backgroundColor: alpha(theme.palette.text.primary, 0.11),
    '& > td': { borderTop: `1px solid ${alpha(theme.palette.text.primary, 0.32)}` },
  },
});

/** How many of a step are still to get: 'Need 150', 'Need 76 of 77' over a bar of what's on hand, or 'Have all'. */
function StillToGet({ need, have, label }: { need: number; have: number; label?: string }) {
  const left = need - have;
  if (have && !left) return <Typography variant="body2" sx={{ color: 'success.main', fontWeight: 700, whiteSpace: 'nowrap' }}>Have all</Typography>;
  const text = (
    <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
      Need <b>{label ?? fmt(left)}</b>
      {have > 0 && <Typography component="span" variant="caption" color="text.secondary"> of {fmt(need)}</Typography>}
    </Typography>
  );
  if (!have) return text;
  // A bar only says something when there's more than one left to get
  return (
    <Tooltip title={`You have ${fmt(have)} of ${fmt(need)}; ${fmt(left)} more to get`}>
      <Box sx={{ display: 'inline-block', lineHeight: 1.2 }}>
        {text}
        {left > 1 && <LinearProgress variant="determinate" value={(100 * have) / need} color="warning" sx={{ height: 3, borderRadius: 2, mt: 0.25 }} />}
      </Box>
    </Tooltip>
  );
}

/** What's left to get, with what's already on hand under it when some is. */
function ToGet({ qty, have }: { qty: number; have?: number }) {
  return (
    <>
      <Box component="span" sx={{ fontWeight: have ? 700 : 400 }}>{fmt(qty)}</Box>
      {!!have && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', whiteSpace: 'nowrap' }}>have {fmt(have)} of {fmt(qty + have)}</Typography>}
    </>
  );
}

const amount = (l: ShoppingLine, names: Names) => (l.kind === 'c' && l.id === COIN ? coins(l.qty) : `${fmt(l.qty)}${l.kind === 'c' ? ` ${names.currency(l.id)}` : ''}`);

/** How a recipe works, in words. `detailed` lists a forge recipe's ingredients, to tell several apart. */
function howLabel(o: RecipeOption, names: Names, detailed = false): string {
  const parts = () => o[2].map(([k, id, q]) => (k === 'c' && id === COIN ? coins(q) : `${fmt(q)} ${k === 'c' ? names.currency(id) : names.item(id)}`)).join(' + ');
  if (o[0] === 'craft') return `Craft: ${o[4].join(', ')} ${o[5]}`;
  if (o[0] === 'forge') {
    // A random forge result is planned on its average, like 0.31 Mystic Clovers a try
    const makes = Number.isInteger(o[1]) ? (o[1] > 1 ? `makes ${o[1]}` : '') : `random, about ${o[1]} a try`;
    const what = [detailed && parts(), makes].filter(Boolean).join(', ');
    return what ? `Mystic Forge: ${what}` : 'Mystic Forge';
  }
  return `Vendor: ${parts()}`;
}

function choiceLabel(book: RecipeBook, id: number, c: Choice, names: Names) {
  return c === 'buy' ? 'Buy on the Trading Post' : c === 'earn' ? earnLabel(id, names)
    : howLabel(book.recipes[id][c], names, book.recipes[id].filter(o => o[0] === 'forge').length > 1);
}

function Shopping({ list, items, names, wallet, account }: {
  list: ReturnType<typeof shoppingList>; items: Record<number, Item> | null; names: Names; wallet: Record<number, number> | null; account: AccountSnapshot | null;
}) {
  const held = new Map(list.used.map(l => [l.id, l.qty]));
  const section = (title: string, hint: string, rows: ReactNode[]) => rows.length > 0 && (
    <Fragment key={title}>
      <TableRow><TableCell colSpan={3} sx={sectionSx}>{title} <Box component="span" sx={{ textTransform: 'none', fontWeight: 400, letterSpacing: 0 }}>· {hint}</Box></TableCell></TableRow>
      {rows}
    </Fragment>
  );
  return (
    <TableContainer component={Paper}>
      <Table size="small" sx={{ '& td': { fontVariantNumeric: 'tabular-nums' } }}>
        <TableHead>
          <TableRow><TableCell>Item</TableCell><TableCell align="right">Still to get</TableCell><TableCell align="right">Cost</TableCell></TableRow>
        </TableHead>
        <TableBody>
          {section('Buy', 'on the Trading Post', list.buy.map(l => (
            <TableRow key={l.id} hover>
              <TableCell><ItemName id={l.id} items={items} names={names} /></TableCell>
              <TableCell align="right"><ToGet qty={l.qty} have={held.get(l.id)} /></TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{coins(l.cost)}</TableCell>
            </TableRow>
          )))}
          {section('Currencies', 'paid to vendors and recipes', list.currencies.map(l => {
            const have = wallet?.[l.id];
            const short = l.id !== COIN && have != null && have < l.qty;
            return (
              <TableRow key={l.id} hover>
                <TableCell>{names.currency(l.id)}</TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  {amount(l, names)}
                  {l.id !== COIN && have != null && <Typography component="span" variant="body2" sx={{ ml: 1, color: short ? 'warning.main' : 'success.main' }}>(have {fmt(have)})</Typography>}
                </TableCell>
                <TableCell align="right">{l.id === COIN ? coins(l.cost) : '–'}</TableCell>
              </TableRow>
            );
          }))}
          {section('Earn in game', 'achievement rewards, drops and account-bound pieces with no recipe on file', list.earn.map(l => (
            <TableRow key={l.id} hover>
              <TableCell>
                <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75 }}><ItemName id={l.id} items={items} names={names} /><DailyTag id={l.id} account={account} /></Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 4 }}>{earnLabel(l.id, names)}</Typography>
              </TableCell>
              <TableCell align="right"><ToGet qty={l.qty} have={held.get(l.id)} /></TableCell>
              <TableCell align="right">–</TableCell>
            </TableRow>
          )))}
          {section('Make', 'deepest steps first', list.crafts.map(c => (
            <TableRow key={`${c.id}:${howLabel(c.option, names)}`} hover>
              <TableCell>
                <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75 }}><ItemName id={c.id} items={items} names={names} /><DailyTag id={c.id} account={account} /></Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 4 }}>{howLabel(c.option, names)}</Typography>
              </TableCell>
              <TableCell align="right"><ToGet qty={+(c.runs * c.option[1]).toFixed(2)} have={held.get(c.id)} /></TableCell>
              <TableCell align="right" sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}>{c.runs > 1 ? `${fmt(c.runs)} times` : 'once'}</TableCell>
            </TableRow>
          )))}
          {section('Already have', 'taken from your bags, bank and storage', list.used.map(l => (
            <TableRow key={l.id} hover>
              <TableCell><ItemName id={l.id} items={items} names={names} /></TableCell>
              <TableCell align="right">{fmt(l.qty)}</TableCell>
              <TableCell align="right">–</TableCell>
            </TableRow>
          )))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function RecipeTree({ plans, book, items, names, onPick, account, focusItem }: {
  plans: PlanNode[]; book: RecipeBook; items: Record<number, Item> | null; names: Names; onPick: (id: number, c: Choice) => void; account: AccountSnapshot | null;
  focusItem?: FocusRequest;
}) {
  // Paths of the open steps; each item itself starts open
  const [open, setOpen] = useState<Set<string>>(() => new Set(plans.map((_, i) => String(i))));
  // The row being pointed out: the item's shallowest place in the tree, with the steps above it opened
  const [seenFocus, setSeenFocus] = useState<FocusRequest>();
  const [focusPath, setFocusPath] = useState<string>();
  if (focusItem !== seenFocus) {
    setSeenFocus(focusItem);
    const path = focusItem && pathTo(plans, +focusItem.key.slice(2));
    setFocusPath(path || undefined);
    if (path) setOpen(s => { const n = new Set(s); path.split('.').forEach((_, i, a) => i < a.length - 1 && n.add(a.slice(0, i + 1).join('.'))); return n; });
  }
  const toggle = (path: string) => setOpen(s => { const n = new Set(s); if (n.has(path)) n.delete(path); else n.add(path); return n; });
  // Expand all opens every step still needed under an item (like the gear list's recipes); Collapse all closes the item again
  const isAllOpen = (paths: Set<string>) => paths.size > 0 && [...paths].every(p => open.has(p));
  const expand = (paths: Set<string>) => setOpen(s => new Set([...s, ...paths]));
  const collapse = (paths: Set<string>) => setOpen(s => new Set([...s].filter(p => !paths.has(p))));
  const everything = allPaths(plans);

  const rows: ReactNode[] = [];
  const walk = (n: PlanNode, path: string, depth: number) => {
    const isOpen = open.has(path);
    const left = n.need - n.have;
    rows.push(
      <TableRow key={path} hover data-focus={path === focusPath ? focusItem?.key : undefined} sx={n.kind === 'i' && n.have > 0 && !left ? doneRowSx : n.children.length ? recipeRowSx : undefined}>
        <TableCell>
          <StillToGet need={n.need} have={n.kind === 'i' ? n.have : 0} label={n.kind === 'c' && n.id === COIN ? coins(n.need) : undefined} />
        </TableCell>
        <TableCell sx={{ pl: 1 + depth * 2.5 }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 0.5, minWidth: 0 }}>
            {n.children.length > 0
              ? <IconButton size="small" onClick={() => toggle(path)} aria-label={isOpen ? 'Collapse' : 'Expand'}>{isOpen ? <ExpandMoreIcon fontSize="small" /> : <ChevronRightIcon fontSize="small" />}</IconButton>
              : <Box sx={{ width: 30, flex: 'none' }} />}
            {n.kind === 'c' && n.id === COIN ? <span>Coin</span> : <ItemName id={n.id} kind={n.kind} items={items} names={names} bold={n.children.length > 0} />}
            {n.kind === 'i' && left > 0 && <DailyTag id={n.id} account={account} />}
            {depth === 0 && n.children.length > 0 && expandAllButton(branchPaths(n, path))}
          </Stack>
        </TableCell>
        <TableCell>
          {n.kind === 'i' && left > 0 && (n.choices.length > 1
            ? <TextField select size="small" variant="standard" fullWidth value={String(n.choice)}
                onChange={e => onPick(n.id, /^\d+$/.test(e.target.value) ? +e.target.value : e.target.value as Choice)}
                slotProps={{ input: { sx: { fontSize: 14 } } }}>
                {n.choices.map(c => <MenuItem key={String(c)} value={String(c)} sx={{ fontSize: 14 }}>{choiceLabel(book, n.id, c, names)}</MenuItem>)}
              </TextField>
            : <Typography variant="body2" color="text.secondary">{choiceLabel(book, n.id, n.choice, names)}</Typography>)}
        </TableCell>
        <TableCell align="right" sx={{ whiteSpace: 'nowrap', color: n.cost ? 'text.primary' : 'text.disabled', fontVariantNumeric: 'tabular-nums' }}>
          {n.cost ? coins(n.cost) : n.kind === 'c' && n.id !== COIN ? '' : '–'}
        </TableCell>
      </TableRow>,
    );
    if (isOpen) n.children.forEach((c, i) => walk(c, `${path}.${i}`, depth + 1));
  };
  const expandAllButton = (paths: Set<string>, sx?: object) => {
    const all = isAllOpen(paths);
    if (!paths.size) return null;
    return (
      <Button size="small" onClick={() => (all ? collapse(paths) : expand(paths))} startIcon={all ? <UnfoldLessIcon /> : <UnfoldMoreIcon />}
        sx={{ ml: 'auto', py: 0, minHeight: 0, flex: 'none', whiteSpace: 'nowrap', ...sx }}>
        {all ? 'Collapse all' : 'Expand all'}
      </Button>
    );
  };
  plans.forEach((p, i) => walk(p, String(i), 0));

  return (
    <TableContainer component={Paper}>
      <Table size="small" sx={{ tableLayout: 'fixed', minWidth: 640 }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ whiteSpace: 'nowrap', width: 128 }}>Still to get</TableCell>
            <TableCell>
              <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
                Item
                {plans.length > 1 && expandAllButton(everything, { ml: 1 })}
              </Stack>
            </TableCell>
            <TableCell sx={{ width: { xs: 200, md: 300 } }}>How</TableCell>
            <TableCell align="right" sx={{ width: 112 }}>Cost</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>{rows}</TableBody>
      </Table>
    </TableContainer>
  );
}

/** The path to the shallowest step for an item, or null when the tree doesn't have it. */
function pathTo(plans: PlanNode[], id: number): string | null {
  let level = plans.map((n, i) => [n, String(i)] as const);
  while (level.length) {
    const hit = level.find(([n]) => n.kind === 'i' && n.id === id);
    if (hit) return hit[1];
    level = level.flatMap(([n, p]) => n.children.map((c, i) => [c, `${p}.${i}`] as const));
  }
  return null;
}

/** The steps Expand all opens under a node (itself included): those with a recipe, skipping ones you have enough of. */
function branchPaths(node: PlanNode, path: string, out = new Set<string>()): Set<string> {
  const enough = node.kind === 'i' && node.have >= node.need;
  if (node.children.length && (!enough || !path.includes('.'))) {
    out.add(path);
    node.children.forEach((c, i) => branchPaths(c, `${path}.${i}`, out));
  }
  return out;
}

function allPaths(plans: PlanNode[]): Set<string> {
  const out = new Set<string>();
  plans.forEach((p, i) => branchPaths(p, String(i), out));
  return out;
}
