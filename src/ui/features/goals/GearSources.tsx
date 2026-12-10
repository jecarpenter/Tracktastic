import { useEffect, useMemo, useState } from 'react';
import { Avatar, Box, IconButton, LinearProgress, List, ListItem, MenuItem, Paper, Stack, Tab, Tabs, TextField, Tooltip, Typography } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { wikiUrl } from '@/domain/text';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import type { AccountSnapshot, GearUnlock, Item } from '@/domain/model';
import { pieceKey, sellsStats, sourcesFor, tradingPostList, type AscendedSource, type Cost, type ShoppingLine } from '@/domain/ascended';
import { coins } from '@/domain/inventory';
import type { CraftInfo, Currency } from '@/application/gameInfo';
import type { Price } from '@/domain/cost';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { RARITY } from '../inventory/verdicts';
import { SubRecipe, useRecipe } from './RecipeCard';
import { strikeSx } from '../../shared/celebrate';

export type Pick = AscendedSource | 'craft' | null;

/** Names and icons for what the vendors take. */
export interface CostLookup { items?: Record<number, Item> | null; currencies?: Record<number, Currency> | null }

const GROUPS: [string, (u: GearUnlock) => boolean][] = [
  ['Armor', u => u.type.includes(':')],
  ['Weapons', u => ['one', 'off', 'two'].includes(pieceKey(u))],
  ['Trinkets', u => ['Amulet', 'Ring', 'Accessory'].includes(pieceKey(u))],
  ['Back', u => pieceKey(u) === 'Back'],
];

const pickValue = (p: Pick) => (p === 'craft' ? 'craft' : p ? String(p.n) : '');

/** One line of costs: "400 [Fractal Relic] 12 [Research Page] 2g". */
export function CostChips({ cost, lookup }: { cost: Cost[]; lookup: CostLookup }) {
  return (
    <Stack direction="row" sx={{ gap: 0.75, flexWrap: 'wrap', alignItems: 'center' }}>
      {cost.map((c, i) => {
        if ('currency' in c && c.currency === 1) return <Typography key={i} variant="body2" sx={{ fontWeight: 600 }}>{coins(c.amount)}</Typography>;
        const info = 'currency' in c ? lookup.currencies?.[c.currency] : 'item' in c ? lookup.items?.[c.item] : undefined;
        return (
          <Tooltip key={i} title={info?.name || ''}>
            <Stack direction="row" sx={{ alignItems: 'center', gap: 0.4 }}>
              <Typography variant="body2" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{c.amount.toLocaleString()}</Typography>
              {info?.icon ? <Avatar src={info.icon} alt={info.name} variant="rounded" sx={{ width: 18, height: 18 }} />
                : <Typography variant="body2" color="text.secondary">{info?.name || '…'}</Typography>}
            </Stack>
          </Tooltip>
        );
      })}
    </Stack>
  );
}

/** The menu on a piece: craft it, or one of the vendors that sell it. */
export function SourceSelect({ u, pick, recipe, sources, onPick }: {
  u: GearUnlock; pick: Pick; recipe?: CraftInfo | null; sources: AscendedSource[]; onPick: (p: Pick) => void;
}) {
  const options = sourcesFor(sources, u);
  return (
    <TextField select size="small" variant="standard" label="Get it from" value={pickValue(pick)} sx={{ minWidth: 200 }}
      slotProps={{
        input: { disableUnderline: true },
        inputLabel: { shrink: true },
        select: {
          displayEmpty: true,
          // Just the name once picked; the vendor and place show beside it
          renderValue: v => (v === 'craft' ? 'Craft it' : options.find(o => String(o.n) === v)?.name
            || <Typography component="span" variant="body2" color="text.secondary">Pick a vendor</Typography>),
        },
      }}
      onChange={e => onPick(e.target.value === 'craft' ? 'craft' : options.find(s => String(s.n) === e.target.value) || null)}>
      {!recipe && <MenuItem value="" disabled>Pick a vendor</MenuItem>}
      {recipe && <MenuItem value="craft">Craft it</MenuItem>}
      {options.map(s => {
        const ok = sellsStats(s, u.stats);
        return (
          <MenuItem key={s.n} value={String(s.n)} disabled={!ok}>
            <Box>
              <Typography variant="body2">{s.name}</Typography>
              <Typography variant="caption" color="text.secondary">{ok ? `${s.vendor} · ${s.where}` : `Doesn't sell ${u.stats}`}</Typography>
            </Box>
          </MenuItem>
        );
      })}
    </TextField>
  );
}

/** "Get all armor from…": one pick for every ascended piece of a kind. */
export function GroupSources({ pieces, picks, recipes, sources, onPick }: {
  pieces: GearUnlock[]; picks: Map<GearUnlock, Pick>; recipes?: Record<number, CraftInfo | null> | null;
  sources: AscendedSource[]; onPick: (u: GearUnlock, p: Pick) => void;
}) {
  const groups = GROUPS.map(([name, test]) => [name, pieces.filter(test)] as const).filter(([, ps]) => ps.length);
  if (!groups.length) return null;
  return (
    <Paper sx={{ p: 2 }}>
      <Typography sx={{ fontWeight: 600 }}>Where to get the ascended pieces</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        Pick a source for a whole group here, or for single pieces below. The shopping list adds up what your picks cost.
      </Typography>
      <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: 1.5, flexWrap: 'wrap' }}>
        {groups.map(([name, ps]) => {
          const craftable = ps.some(u => u.itemId && recipes?.[u.itemId]);
          const options = sources.filter(s => ps.some(u => sourcesFor([s], u).length));
          const values = new Set(ps.map(u => pickValue(picks.get(u) || null)));
          const value = values.size === 1 ? [...values][0] : 'mixed';
          return (
            <TextField key={name} select size="small" label={`${name} (${ps.length})`} value={value} sx={{ minWidth: 220, flex: 1 }}
              slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
              onChange={e => {
                const v = e.target.value;
                ps.forEach(u => {
                  if (v === 'craft') { if (u.itemId && recipes?.[u.itemId]) onPick(u, 'craft'); return; }
                  const s = options.find(o => String(o.n) === v);
                  if (s && sourcesFor([s], u).length && sellsStats(s, u.stats)) onPick(u, s);
                });
              }}>
              <MenuItem value="mixed" disabled>Mixed</MenuItem>
              <MenuItem value="" disabled>Pick a source</MenuItem>
              {craftable && <MenuItem value="craft">Craft them</MenuItem>}
              {options.map(s => <MenuItem key={s.n} value={String(s.n)}>{s.name} · {s.vendor}</MenuItem>)}
            </TextField>
          );
        })}
      </Stack>
    </Paper>
  );
}

/**
 * The shopping list as a Trading Post run: items it doesn't sell are broken down into the ones it
 * does, looked up a level at a time as their recipes arrive.
 */
function useTradingPostList(lines: ShoppingLine[], account?: AccountSnapshot | null) {
  const { loadPrices, gameInfo } = useServices();
  const [known, setKnown] = useState<{ prices: Record<number, Price>; traded: Record<number, boolean>; recipes: Record<number, CraftInfo | null> }>(
    { prices: {}, traded: {}, recipes: {} });
  const key = JSON.stringify(lines);
  const list = useMemo(() => tradingPostList(lines, account, id => known.traded[id], id => known.recipes[id]),
    [key, account, known]); // eslint-disable-line react-hooks/exhaustive-deps
  const ask = list.unknown.join();
  useEffect(() => {
    if (!list.unknown.length) return;
    let live = true;
    const priceIds = list.unknown.filter(id => known.traded[id] === undefined);
    const recipeIds = list.unknown.filter(id => known.traded[id] === false && !(id in known.recipes));
    Promise.all([
      priceIds.length ? loadPrices(priceIds).catch(() => null) : Promise.resolve({} as Record<number, Price>),
      Promise.all(recipeIds.map(id => gameInfo.craftInfo(id).catch(() => null).then(r => [id, r] as const))),
    ]).then(([p, rs]) => {
      if (!live) return;
      setKnown(k => ({
        prices: { ...k.prices, ...p },
        // If prices can't be read, treat items as sold so the list still shows them
        traded: { ...k.traded, ...Object.fromEntries(priceIds.map(id => [id, p ? !!p[id] : true])) },
        recipes: { ...k.recipes, ...Object.fromEntries(rs) },
      }));
    });
    return () => { live = false; };
  }, [ask]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...list, prices: known.prices, loading: list.unknown.length > 0 };
}

export function ShoppingList({ all, pieces, lookup: given, account, unpicked = 0 }: {
  all: ShoppingLine[];
  /** Each piece's own list, for a tab per piece. */
  pieces: { label: string; lines: ShoppingLine[] }[];
  lookup: CostLookup; account?: AccountSnapshot | null;
  /** Pieces with no source yet, so not counted. */
  unpicked?: number;
}) {
  const { loadItems } = useServices();
  const [tab, setTab] = useState('all');
  const piece = pieces.find(p => p.label === tab);
  const lines = piece ? piece.lines : all;
  // Coin is said in the total; the rest becomes a Trading Post run
  const coin = lines.find(l => l.kind === 'currency' && l.id === 1);
  const list = useTradingPostList(lines.filter(l => l !== coin), account);
  const { buy, other: earn, covered, prices, loading } = list;
  const gathered = earn.filter(l => l.have != null && l.have >= l.need).length;
  // Names and icons for what the breakdown turned up
  const more = [...buy, ...earn].filter(l => l.kind === 'item' && !given.items?.[l.id]).map(l => l.id);
  const { data: moreItems } = useLoad(more.length ? () => loadItems(more) : null, [more.join()]);
  const lookup: CostLookup = { ...given, items: { ...given.items, ...moreItems } };
  if (!all.length && !unpicked) return null;

  const left = (l: ShoppingLine) => Math.max(l.need - (l.have || 0), 0);
  const tp = buy.reduce((sum, l) => sum + (prices[l.id]?.sell || 0) * left(l), 0);
  const vendorCoin = coin ? left(coin) : 0;
  // Cheapest first is no help on a list; biggest spend first is
  const rows = [...buy].sort((x, y) => (prices[y.id]?.sell || 0) * left(y) - (prices[x.id]?.sell || 0) * left(x));
  return (
    <>
    <Paper>
      {pieces.length > 1 && (
        <Tabs value={piece ? tab : 'all'} onChange={(_, v: string) => setTab(v)} variant="scrollable" scrollButtons="auto"
          sx={{ borderBottom: 1, borderColor: 'divider', minHeight: 40, '& .MuiTab-root': { minHeight: 40, textTransform: 'none' } }}>
          <Tab value="all" label="All pieces" />
          {pieces.map(p => <Tab key={p.label} value={p.label} label={p.label[0].toUpperCase() + p.label.slice(1)} />)}
        </Tabs>
      )}
      <Stack direction="row" sx={{ p: 2, pb: 1, gap: 2, alignItems: 'flex-start' }}>
        <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
          {[loading ? 'Working out what to buy…'
            : buy.length ? `Everything left to buy for ${piece ? `the ${piece.label}` : "the pieces you don't have yet"}. Parts the Trading Post doesn't sell are broken down into ones it does.`
              : 'Nothing left to buy on the Trading Post.',
          covered > 0 && `You already have enough of ${covered} other material${covered === 1 ? '' : 's'}.`,
          !piece && unpicked && `Pick a source for ${unpicked} more piece${unpicked === 1 ? '' : 's'} to add ${unpicked === 1 ? 'it' : 'them'}.`].filter(Boolean).join(' ')}
        </Typography>
        {!loading && (tp > 0 || vendorCoin > 0) && (
          <Tooltip title={[tp > 0 && `${coins(tp)} on the Trading Post`, vendorCoin > 0 && `${coins(vendorCoin)} to vendors`].filter(Boolean).join(' + ')}>
            <Box sx={{ textAlign: 'right', flex: 'none' }}>
              <Typography variant="caption" color="text.secondary" component="div">Gold needed</Typography>
              <Typography sx={{ fontSize: 20, fontWeight: 700, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>{coins(tp + vendorCoin)}</Typography>
              {tp > 0 && vendorCoin > 0 && <Typography variant="caption" color="text.secondary">{coins(tp)} TP + {coins(vendorCoin)} vendors</Typography>}
            </Box>
          </Tooltip>
        )}
      </Stack>
      {rows.length > 0 && (
        <List disablePadding>
          {rows.map(l => <ShoppingRow key={l.id} line={l} lookup={lookup} price={prices[l.id]?.sell} account={account} />)}
        </List>
      )}
    </Paper>
    {earn.length > 0 && !loading && (
      <>
        <Typography variant="overline" component="h3" color="text.secondary" sx={{ display: 'block', mt: 2.5, mb: 1, fontWeight: 700 }}>
          Earn in game or from vendors{piece ? ` · ${piece.label}` : ''}
        </Typography>
        <Paper>
          <Typography variant="body2" color="text.secondary" sx={{ p: 2, pb: 1 }}>
            {gathered === earn.length ? 'You have all of these now.'
              : `The Trading Post doesn't sell these. ${gathered ? `You have ${gathered} of ${earn.length}; the` : 'The'} counts update from your account as you collect them.`}
          </Typography>
          <List disablePadding>
            {[...earn].sort((x, y) => Number(x.have != null && x.have >= x.need) - Number(y.have != null && y.have >= y.need)).map(l => <EarnRow key={`${l.kind}:${l.id}`} line={l} lookup={lookup} />)}
          </List>
        </Paper>
      </>
    )}
    </>
  );
}

/** Something to collect: what it's for, how many you have of how many, and a wiki link for where it comes from. */
function EarnRow({ line: l, lookup }: { line: ShoppingLine; lookup: CostLookup }) {
  const info = l.kind === 'currency' ? lookup.currencies?.[l.id] : lookup.items?.[l.id];
  const done = l.have != null && l.have >= l.need;
  return (
    <ListItem divider sx={{ py: 0.75 }}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.25, width: '100%' }}>
        {done ? <CheckCircleIcon color="success" sx={{ width: 28 }} />
          : info?.icon ? <Avatar src={info.icon} alt="" variant="rounded"
            sx={{ width: 28, height: 28, border: 1, borderColor: (l.kind === 'item' && RARITY[(info as Item).rarity]) || 'divider' }} />
            : <Box sx={{ width: 28 }} />}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap><Box component="span" sx={strikeSx(done)}>{info?.name || '…'}</Box></Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="div">For {l.for.join(', ')}</Typography>
        </Box>
        {l.have != null && !done && (
          <LinearProgress variant="determinate" value={Math.min(100, (l.have / l.need) * 100)} sx={{ width: 64, borderRadius: 1, flex: 'none' }} />
        )}
        <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums', minWidth: 90, textAlign: 'right', color: done ? 'success.main' : 'text.primary' }}>
          {l.have == null ? '' : `${l.have.toLocaleString()} / `}{l.need.toLocaleString()}
        </Typography>
        {info?.name && (
          <Tooltip title="Where to get it, on the wiki">
            <IconButton size="small" href={wikiUrl(info.name)} target="_blank" rel="noreferrer" aria-label={`${info.name} on the wiki`}>
              <OpenInNewIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Stack>
    </ListItem>
  );
}

function ShoppingRow({ line: l, lookup, price, account }: {
  line: ShoppingLine; lookup: CostLookup; price?: number; account?: AccountSnapshot | null;
}) {
  const [open, setOpen] = useState(false);
  const info = l.kind === 'currency' ? lookup.currencies?.[l.id] : lookup.items?.[l.id];
  const left = Math.max(l.need - (l.have || 0), 0);
  const recipe = useRecipe(l.id, !open);
  return (
    <ListItem divider sx={{ display: 'block', py: 0.75 }}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.25 }}>
        {info?.icon ? <Avatar src={info.icon} alt="" variant="rounded"
          sx={{ width: 28, height: 28, border: 1, borderColor: (l.kind === 'item' && RARITY[(info as Item).rarity]) || 'divider' }} />
          : <Box sx={{ width: 28 }} />}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{info?.name || '…'}</Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="div">For {l.for.join(', ')}</Typography>
        </Box>
        {price != null && left > 0 && <Typography variant="caption" color="text.secondary">{coins(price * left)}</Typography>}
        <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums', minWidth: 110, textAlign: 'right', color: left ? 'text.primary' : 'success.main' }}>
          {l.have == null ? '' : `${l.have.toLocaleString()} / `}{l.need.toLocaleString()}
        </Typography>
        {l.kind === 'item' && (
          <Tooltip title={open ? 'Hide' : 'How to make it'}>
            <IconButton size="small" onClick={() => setOpen(o => !o)} aria-label={`How to make ${info?.name || 'it'}`}>
              {open ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
        )}
      </Stack>
      {open && (
        <Box sx={{ pl: 5 }}>
          <SubRecipe recipe={recipe} account={account} times={Math.max(left, 1)} />
        </Box>
      )}
    </ListItem>
  );
}

