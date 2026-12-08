import { useMemo, useState } from 'react';
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Chip, CircularProgress, Dialog, DialogContent,
  DialogTitle, Divider, FormControlLabel, IconButton, InputAdornment, MenuItem, Stack, Switch, Tab as MuiTab, Tabs, TextField,
  ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import FindItemPage from '../search/FindItemPage';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';
import GridIcon from '@mui/icons-material/GridViewOutlined';
import ListIcon from '@mui/icons-material/ViewListOutlined';
import type { AccountSnapshot, Bag, BagSlot, Goal, ProgressContext } from '@/domain/model';
import {
  analyzeInventory, coins, goalNeeds, LET_GO, VERDICT_ORDER, type InventoryRow, type Verdict,
} from '@/domain/inventory';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { useStoredState } from '../../hooks/useStoredState';
import BagGrid from './BagGrid';
import { ItemDetails, ItemIcon, typeLabel, VerdictChip, whereLabel } from './ItemDetails';
import { RARITY, VERDICT_META } from './verdicts';

const PAGE = 50;
/** The "Bags of" choice that shows everything the account holds in one grid. */
const WHOLE_ACCOUNT = '__account';
type Sort = 'verdict' | 'value' | 'name';
type Mode = 'bags' | 'list';
/** A single verdict, every "let it go" verdict together, or everything. */
type Filter = Verdict | 'letgo' | 'all';

interface Props {
  account: AccountSnapshot | null;
  apiKey: string;
  goals: Goal[];
  ctx: ProgressContext;
  onConnect: () => void;
}
/** The advice on what to keep, or searching the account for an item. */
type Tab = 'advice' | 'find';

export default function InventoryPage({ account, apiKey, goals, ctx, onConnect }: Props) {
  const services = useServices();
  const [tab, setTab] = useStoredState<Tab>('inventoryTab', 'advice');
  const [mode, setMode] = useStoredState<Mode>('inventoryMode', 'bags');
  const [filter, setFilter] = useState<Filter>('all');
  const [place, setPlace] = useState('carried');
  const [pickedBagPlace, setBagPlace] = useStoredState<string>('inventoryBags', '');
  const [combined, setCombined] = useStoredState('inventoryCombined', false);
  const [withStorage, setWithStorage] = useStoredState('inventoryWithStorage', false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('verdict');
  const [shown, setShown] = useState(PAGE);
  const [selected, setSelected] = useState<InventoryRow | null>(null);

  const stacks = account?.stacks;
  const bags = account?.bags;
  const key = apiKey.trim();
  // Reload item details after each sync; bag items are looked up too, for their names and icons
  const { data: info, error } = useLoad(
    stacks && key ? () => services.loadInventoryInfo(key, [...new Set([
      ...stacks.map(s => s.id),
      ...Object.values(bags || {}).flat().flatMap(b => (b.itemId ? [b.itemId] : [])),
    ])]) : null,
    [account?.syncedAt?.getTime()],
  );

  const needs = useMemo(() => goalNeeds(goals, ctx), [goals, ctx]);
  const rows = useMemo(() => (info ? analyzeInventory(account, info, needs) : []), [account, info, needs]);
  const rowById = useMemo(() => new Map(rows.map(r => [r.id, r])), [rows]);
  const places = useMemo(() => [...new Set((stacks || []).map(s => s.where))], [stacks]);
  // Characters first, then the bank and shared slots
  const bagPlaces = useMemo(() => {
    const names = Object.keys(bags || {});
    const shared = ['Bank', 'Shared slots'];
    return [...names.filter(n => !shared.includes(n)), ...shared.filter(n => names.includes(n))];
  }, [bags]);
  const bagPlace = pickedBagPlace === WHOLE_ACCOUNT || bagPlaces.includes(pickedBagPlace) ? pickedBagPlace : bagPlaces[0] || '';
  const whole = bagPlace === WHOLE_ACCOUNT;
  const counted = (where: string) => withStorage || where !== 'Material storage';

  // The whole account as one grid: every item once with its total, grouped by type then A–Z
  const accountBag = useMemo((): Bag | null => {
    if (!whole || !stacks || !info) return null;
    const totals = new Map<number, number>();
    stacks.forEach(s => { if (withStorage || s.where !== 'Material storage') totals.set(s.id, (totals.get(s.id) || 0) + s.count); });
    const item = (id: number) => info.items[id];
    const slots = [...totals]
      .sort(([a], [b]) => (item(a)?.type || '').localeCompare(item(b)?.type || '') || (item(a)?.name || '').localeCompare(item(b)?.name || ''))
      .map(([id, count]): BagSlot => ({ id, count, binding: '' }));
    return { label: withStorage ? 'Whole account, with material storage' : 'Whole account', slots };
  }, [whole, stacks, info, withStorage]);

  const inPlace = (r: InventoryRow) => {
    if (mode === 'bags') return whole ? Object.keys(r.where).some(counted) : !!r.where[bagPlace];
    return place === 'all' ? true
      : place === 'carried' ? Object.keys(r.where).some(w => w !== 'Material storage')
        : !!r.where[place];
  };
  const byPlace = rows.filter(inPlace);
  const counts: Partial<Record<Verdict, number>> = {};
  byPlace.forEach(r => { counts[r.verdict] = (counts[r.verdict] || 0) + 1; });
  const q = query.trim().toLowerCase();
  const matches = (r: InventoryRow) => (filter === 'all' || (filter === 'letgo' ? LET_GO.has(r.verdict) : r.verdict === filter))
    && (!q || r.item.name.toLowerCase().includes(q));
  const list = byPlace.filter(matches)
    .sort(sort === 'value' ? (a, b) => b.value - a.value
      : sort === 'name' ? (a, b) => a.item.name.localeCompare(b.item.name)
        : (a, b) => VERDICT_ORDER.indexOf(a.verdict) - VERDICT_ORDER.indexOf(b.verdict) || a.item.name.localeCompare(b.item.name));
  const letGo = byPlace.filter(r => LET_GO.has(r.verdict));
  const letGoValue = letGo.reduce((n, r) => n + r.value, 0);
  // In the bags, count slots rather than kinds of item: that's the space the player gets back
  const bagSlots = whole ? accountBag?.slots || [] : (bags?.[bagPlace] || []).flatMap(b => b.slots);
  const freeable = bagSlots.filter(s => s && LET_GO.has(rowById.get(s.id)?.verdict as Verdict)).length;

  const reset = () => setShown(PAGE);
  const pick = (f: Filter) => { setFilter(filter === f ? 'all' : f); reset(); };

  const tabs = (
    <>
      <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>Inventory</Typography>
      <Tabs value={tab} onChange={(_, t: Tab) => setTab(t)} sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}>
        <MuiTab value="advice" label="Keep or let go" />
        <MuiTab value="find" label="Find an item" />
      </Tabs>
    </>
  );
  if (tab === 'find') {
    return <Box>{tabs}<FindItemPage account={account} onConnect={onConnect} embedded /></Box>;
  }

  return (
    <Box>
      {tabs}
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ alignItems: 'flex-start', gap: { xs: 0, sm: 2 }, mb: { xs: 2, sm: 0 } }}>
        <Box sx={{ flex: 1 }}>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            What every item is, whether a goal or an unfinished collection still needs it, and what to do with it if
            nothing does. Hover an item for the advice; click it for recipes and the wiki.
          </Typography>
        </Box>
        {info && (
          <ToggleButtonGroup size="small" exclusive value={mode} onChange={(_, m: Mode | null) => m && setMode(m)} aria-label="Layout">
            <ToggleButton value="bags" aria-label="Bags"><GridIcon fontSize="small" sx={{ mr: 0.5 }} />Bags</ToggleButton>
            <ToggleButton value="list" aria-label="List"><ListIcon fontSize="small" sx={{ mr: 0.5 }} />List</ToggleButton>
          </ToggleButtonGroup>
        )}
      </Stack>

      {!account ? (
        <Alert severity="info">Connect your account to see your inventory. The key needs the "inventories" permission.</Alert>
      ) : !stacks ? (
        <Alert severity="warning">Your API key can't see inventories. Make a key with the "inventories" and "characters" permissions.</Alert>
      ) : error ? (
        <Alert severity="error">Could not load item details: {error}</Alert>
      ) : !info ? (
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, py: 4 }}>
          <CircularProgress size={22} /><Typography color="text.secondary">Looking up {new Set(stacks.map(s => s.id)).size} items…</Typography>
        </Stack>
      ) : (
        <>
          {!info.progress && (
            <Alert severity="info" sx={{ mb: 2 }}>
              Your key lacks the "progression" permission, so every collection counts as unfinished.
            </Alert>
          )}
          <Alert severity="success" icon={false} sx={{ mb: 2 }}>
            {mode === 'bags' && whole
              ? <><strong>{freeable}</strong> of the {bagSlots.length} kinds of items on your account look safe to sell, salvage or destroy</>
              : mode === 'bags'
              ? <><strong>{freeable}</strong> of the {bagSlots.filter(Boolean).length} filled slots here hold items that look safe to sell, salvage or destroy</>
              : <><strong>{letGo.length}</strong> of {byPlace.length} kinds of items look safe to sell, salvage or destroy</>}
            {letGoValue > 0 && <> (about <strong>{coins(letGoValue)}</strong> together)</>}.
            Nothing here deletes anything: the advice is based on your goals, collections and unlocks, and can't see
            Mystic Forge recipes, so check an item's recipes or wiki page if you're unsure.
          </Alert>

          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75, mb: 1.5 }}>
            <Chip label={`All (${byPlace.length})`} color={filter === 'all' ? 'primary' : 'default'}
              variant={filter === 'all' ? 'filled' : 'outlined'} onClick={() => { setFilter('all'); reset(); }} />
            {letGo.length > 0 && (
              <Chip label={`Can let go (${letGo.length})`} color={filter === 'letgo' ? 'warning' : 'default'}
                variant={filter === 'letgo' ? 'filled' : 'outlined'} onClick={() => pick('letgo')} />
            )}
            {VERDICT_ORDER.filter(v => counts[v]).map(v => (
              <Chip key={v} label={`${VERDICT_META[v].label} (${counts[v]})`} color={filter === v ? VERDICT_META[v].color : 'default'}
                variant={filter === v ? 'filled' : 'outlined'} onClick={() => pick(v)} />
            ))}
          </Stack>

          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5, mb: 2 }}>
            <TextField size="small" placeholder={mode === 'bags' ? 'Highlight items by name' : 'Search items'} value={query}
              onChange={e => { setQuery(e.target.value); reset(); }} sx={{ flex: 1 }}
              slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }} />
            {mode === 'bags' ? (
              <>
                <TextField select size="small" label="Bags of" value={bagPlace} onChange={e => setBagPlace(e.target.value)} sx={{ minWidth: 220 }}>
                  <MenuItem value={WHOLE_ACCOUNT}>Whole account, combined</MenuItem>
                  <Divider />
                  {bagPlaces.map(p => <MenuItem key={p} value={p}>{p}</MenuItem>)}
                </TextField>
                {whole ? (
                  <FormControlLabel sx={{ mx: 0, flex: 'none' }} label="Include material storage"
                    control={<Switch size="small" checked={withStorage} onChange={e => setWithStorage(e.target.checked)} />} />
                ) : (
                  <FormControlLabel sx={{ mx: 0, flex: 'none' }} label="Combine bags"
                    control={<Switch size="small" checked={combined} onChange={e => setCombined(e.target.checked)} />} />
                )}
              </>
            ) : (
              <>
                <TextField select size="small" label="Where" value={place} onChange={e => { setPlace(e.target.value); reset(); }} sx={{ minWidth: 200 }}>
                  <MenuItem value="carried">Bags, bank and shared slots</MenuItem>
                  <MenuItem value="all">Everywhere, with material storage</MenuItem>
                  {places.map(p => <MenuItem key={p} value={p}>{p}</MenuItem>)}
                </TextField>
                <TextField select size="small" label="Sort by" value={sort} onChange={e => setSort(e.target.value as Sort)} sx={{ minWidth: 150 }}>
                  <MenuItem value="verdict">Advice</MenuItem>
                  <MenuItem value="value">Value</MenuItem>
                  <MenuItem value="name">Name</MenuItem>
                </TextField>
              </>
            )}
          </Stack>

          {mode === 'bags' ? (
            bagPlaces.length ? (
              <BagGrid bags={whole ? (accountBag ? [accountBag] : []) : bags?.[bagPlace] || []} combined={!whole && combined} title={bagPlace === 'Bank' ? 'Bank' : `${bagPlace}'s bags`} rows={rowById} items={info.items} lit={matches} onSelect={setSelected} />
            ) : (
              <Alert severity="info">No bags to show. Bags need a key with both the "inventories" and "characters" permissions.</Alert>
            )
          ) : (
            <>
              {list.length === 0 && <Typography color="text.secondary" sx={{ py: 3 }}>No items match.</Typography>}
              {list.slice(0, shown).map(r => <ItemRow key={r.id} row={r} />)}
              {list.length > shown && (
                <Button fullWidth variant="outlined" sx={{ mt: 1 }} onClick={() => setShown(s => s + PAGE)}>
                  Show more ({list.length - shown} left)
                </Button>
              )}
            </>
          )}
        </>
      )}

      {selected && <ItemDialog row={selected} onClose={() => setSelected(null)} />}
    </Box>
  );
}

function ItemRow({ row }: { row: InventoryRow }) {
  const { item } = row;
  return (
    <Accordion disableGutters sx={{ mb: 1, '&:before': { display: 'none' } }} slotProps={{ transition: { unmountOnExit: true } }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Stack direction="row" sx={{ gap: 1.5, alignItems: 'flex-start', width: '100%', pr: 1, minWidth: 0 }}>
          <ItemIcon item={item} count={row.count} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1, alignItems: 'flex-start' }}>
              <Typography sx={{ fontWeight: 600 }}>{item.name}</Typography>
              <VerdictChip row={row} />
            </Stack>
            <Typography variant="caption" color="text.secondary" component="div">
              {item.rarity} {typeLabel(item)} · {whereLabel(row)}
            </Typography>
            <Typography variant="body2" sx={{ mt: 0.5 }}>{row.reasons[0]}</Typography>
          </Box>
        </Stack>
      </AccordionSummary>
      <AccordionDetails sx={{ pt: 0, pl: { xs: 2, sm: 9 } }}>
        <ItemDetails row={row} skipFirst />
      </AccordionDetails>
    </Accordion>
  );
}

function ItemDialog({ row, onClose }: { row: InventoryRow; onClose: () => void }) {
  const { item } = row;
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ pr: 6 }}>
        <Stack direction="row" sx={{ gap: 1.5, alignItems: 'center' }}>
          <ItemIcon item={item} count={row.count} />
          <Box sx={{ minWidth: 0 }}>
            <Box sx={{ color: RARITY[item.rarity] }}>{item.name}</Box>
            <Typography variant="caption" color="text.secondary" component="div">
              {item.rarity} {typeLabel(item)} · {whereLabel(row)}
            </Typography>
          </Box>
        </Stack>
        <IconButton aria-label="Close" onClick={onClose} sx={{ position: 'absolute', right: 8, top: 8 }}><CloseIcon /></IconButton>
      </DialogTitle>
      <DialogContent>
        <Box sx={{ mb: 1.5 }}><VerdictChip row={row} /></Box>
        <ItemDetails row={row} />
      </DialogContent>
    </Dialog>
  );
}
