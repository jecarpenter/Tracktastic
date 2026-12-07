import { useMemo, useState } from 'react';
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Chip, CircularProgress, InputAdornment,
  MenuItem, Stack, TextField, Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import SearchIcon from '@mui/icons-material/Search';
import type { AccountSnapshot, Goal, Item, ProgressContext } from '@/domain/model';
import {
  analyzeInventory, coins, goalNeeds, LET_GO, VERDICT_ORDER, type InventoryRow, type Verdict,
} from '@/domain/inventory';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { WikiButton } from '../../shared/common';
import { RARITY, VERDICT_META } from './verdicts';

const PAGE = 50;
type Sort = 'verdict' | 'value' | 'name';

interface Props {
  account: AccountSnapshot | null;
  apiKey: string;
  goals: Goal[];
  ctx: ProgressContext;
}

export default function InventoryPage({ account, apiKey, goals, ctx }: Props) {
  const services = useServices();
  const [verdict, setVerdict] = useState<Verdict | 'all'>('all');
  const [place, setPlace] = useState('carried');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('verdict');
  const [shown, setShown] = useState(PAGE);

  const stacks = account?.stacks;
  const key = apiKey.trim();
  // Reload item details after each sync
  const { data: info, error } = useLoad(
    stacks && key ? () => services.loadInventoryInfo(key, [...new Set(stacks.map(s => s.id))]) : null,
    [account?.syncedAt?.getTime()],
  );

  const needs = useMemo(() => goalNeeds(goals, ctx), [goals, ctx]);
  const rows = useMemo(() => (info ? analyzeInventory(account, info, needs) : []), [account, info, needs]);
  const places = useMemo(() => [...new Set((stacks || []).map(s => s.where))], [stacks]);

  const inPlace = (r: InventoryRow) => place === 'all' ? true
    : place === 'carried' ? Object.keys(r.where).some(w => w !== 'Material storage')
      : !!r.where[place];
  const byPlace = rows.filter(inPlace);
  const counts: Partial<Record<Verdict, number>> = {};
  byPlace.forEach(r => { counts[r.verdict] = (counts[r.verdict] || 0) + 1; });
  const q = query.trim().toLowerCase();
  const list = byPlace
    .filter(r => (verdict === 'all' || r.verdict === verdict) && (!q || r.item.name.toLowerCase().includes(q)))
    .sort(sort === 'value' ? (a, b) => b.value - a.value
      : sort === 'name' ? (a, b) => a.item.name.localeCompare(b.item.name)
        : (a, b) => VERDICT_ORDER.indexOf(a.verdict) - VERDICT_ORDER.indexOf(b.verdict) || a.item.name.localeCompare(b.item.name));
  const letGo = byPlace.filter(r => LET_GO.has(r.verdict));
  const letGoValue = letGo.reduce((n, r) => n + r.value, 0);
  const reset = () => setShown(PAGE);

  return (
    <Box>
      <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>Inventory</Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Everything in your bags, bank and shared slots: what it is, whether a goal or an unfinished collection still
        needs it, and what to do with it if nothing does.
      </Typography>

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
            <strong>{letGo.length}</strong> of {byPlace.length} kinds of items look safe to sell, salvage or destroy
            {letGoValue > 0 && <> (about <strong>{coins(letGoValue)}</strong> together)</>}.
            Nothing here deletes anything: the advice is based on your goals, collections and unlocks, and can't see
            Mystic Forge recipes, so check an item's recipes or wiki page if you're unsure.
          </Alert>

          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75, mb: 1.5 }}>
            <Chip label={`All (${byPlace.length})`} color={verdict === 'all' ? 'primary' : 'default'}
              variant={verdict === 'all' ? 'filled' : 'outlined'} onClick={() => { setVerdict('all'); reset(); }} />
            {VERDICT_ORDER.filter(v => counts[v]).map(v => (
              <Chip key={v} label={`${VERDICT_META[v].label} (${counts[v]})`} color={verdict === v ? VERDICT_META[v].color : 'default'}
                variant={verdict === v ? 'filled' : 'outlined'} onClick={() => { setVerdict(verdict === v ? 'all' : v); reset(); }} />
            ))}
          </Stack>

          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5, mb: 2 }}>
            <TextField size="small" placeholder="Search items" value={query} onChange={e => { setQuery(e.target.value); reset(); }}
              sx={{ flex: 1 }} slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }} />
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
          </Stack>

          {list.length === 0 && <Typography color="text.secondary" sx={{ py: 3 }}>No items match.</Typography>}
          {list.slice(0, shown).map(r => <ItemRow key={r.id} row={r} />)}
          {list.length > shown && (
            <Button fullWidth variant="outlined" sx={{ mt: 1 }} onClick={() => setShown(s => s + PAGE)}>
              Show more ({list.length - shown} left)
            </Button>
          )}
        </>
      )}
    </Box>
  );
}

function ItemRow({ row }: { row: InventoryRow }) {
  const { item } = row;
  const meta = VERDICT_META[row.verdict];
  const places = Object.entries(row.where);
  const where = places.map(([w, n]) => (places.length > 1 ? `${w} ×${n}` : w)).join(' · ');
  return (
    <Accordion disableGutters sx={{ mb: 1, '&:before': { display: 'none' } }} slotProps={{ transition: { unmountOnExit: true } }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Stack direction="row" sx={{ gap: 1.5, alignItems: 'flex-start', width: '100%', pr: 1, minWidth: 0 }}>
          <Box sx={{ position: 'relative', flex: 'none' }}>
            <Box component="img" src={item.icon} alt="" loading="lazy"
              sx={{ width: 40, height: 40, borderRadius: 0.5, border: 2, borderColor: RARITY[item.rarity] || 'divider', display: 'block' }} />
            {row.count > 1 && (
              <Box sx={{ position: 'absolute', right: 2, bottom: 0, fontSize: 11, fontWeight: 700, color: '#fff', textShadow: '0 0 3px #000, 0 0 2px #000' }}>
                {row.count}
              </Box>
            )}
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1, alignItems: 'flex-start' }}>
              <Typography sx={{ fontWeight: 600 }}>{item.name}</Typography>
              <Chip size="small" label={meta.label} color={meta.color} variant={meta.color === 'default' ? 'outlined' : 'filled'} sx={{ flex: 'none' }} />
            </Stack>
            <Typography variant="caption" color="text.secondary" component="div">
              {item.rarity} {typeLabel(item)} · {where}
            </Typography>
            <Typography variant="body2" sx={{ mt: 0.5 }}>{row.reasons[0]}</Typography>
          </Box>
        </Stack>
      </AccordionSummary>
      <AccordionDetails sx={{ pt: 0, pl: { xs: 2, sm: 9 } }}>
        {row.reasons.slice(1).map(r => <Typography key={r} variant="body2" sx={{ mb: 0.5 }}>{r}</Typography>)}
        {row.description && <Typography variant="body2" color="text.secondary" sx={{ mt: 1, fontStyle: 'italic' }}>{row.description}</Typography>}
        {row.bound.has('Character') && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Soulbound: only that character can use it.</Typography>}
        <Recipes id={item.id} name={item.name} />
      </AccordionDetails>
    </Accordion>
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

function typeLabel(item: Item) {
  const sub = item.details?.type;
  const names: Record<string, string> = { CraftingMaterial: 'crafting material', UpgradeComponent: 'upgrade', MiniPet: 'miniature', Gathering: 'gathering tool' };
  const t = names[item.type] || item.type.toLowerCase();
  return sub && sub !== 'Default' && sub !== 'Generic' ? `${t} (${sub.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()})` : t;
}
