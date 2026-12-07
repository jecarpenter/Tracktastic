import { useEffect, useMemo, useState } from 'react';
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Chip, CircularProgress, InputAdornment,
  MenuItem, Stack, TextField, Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import SearchIcon from '@mui/icons-material/Search';
import { analyzeInventory, coins, goalNeeds, loadInventoryInfo, RARITY, recipesUsing, VERDICTS } from '../inventory';
import { WikiButton } from './common';

const PAGE = 50;
const LET_GO = new Set(['sell', 'salvage', 'vendor', 'discard']);

export default function InventoryPage({ account, apiKey, goals, ctx, bitNames }) {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [verdict, setVerdict] = useState('all');
  const [place, setPlace] = useState('carried');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('verdict');
  const [shown, setShown] = useState(PAGE);

  const stacks = account?.stacks;
  const syncedAt = account?.syncedAt?.getTime();
  useEffect(() => {
    if (!stacks || !apiKey.trim()) return;
    let live = true;
    setError('');
    loadInventoryInfo(apiKey.trim(), [...new Set(stacks.map(s => s.id))])
      .then(r => live && setInfo(r))
      .catch(err => live && setError(err.message));
    return () => { live = false; };
  }, [syncedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const needs = useMemo(() => goalNeeds(goals, ctx, bitNames), [goals, ctx, bitNames]);
  const rows = useMemo(() => (info ? analyzeInventory(account, info, needs) : []), [account, info, needs]);
  const places = useMemo(() => [...new Set((stacks || []).map(s => s.where))], [stacks]);

  const inPlace = r => place === 'all' ? true
    : place === 'carried' ? Object.keys(r.where).some(w => w !== 'Material storage')
      : !!r.where[place];
  const byPlace = rows.filter(inPlace);
  const counts = byPlace.reduce((c, r) => ({ ...c, [r.verdict]: (c[r.verdict] || 0) + 1 }), {});
  const q = query.trim().toLowerCase();
  const list = byPlace
    .filter(r => (verdict === 'all' || r.verdict === verdict) && (!q || r.item.name.toLowerCase().includes(q)))
    .sort(sort === 'value' ? (a, b) => b.value - a.value
      : sort === 'name' ? (a, b) => a.item.name.localeCompare(b.item.name)
        : (a, b) => VERDICTS[a.verdict].order - VERDICTS[b.verdict].order || a.item.name.localeCompare(b.item.name));
  const letGo = byPlace.filter(r => LET_GO.has(r.verdict));
  const letGoValue = letGo.reduce((n, r) => n + r.value, 0);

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
              variant={verdict === 'all' ? 'filled' : 'outlined'} onClick={() => { setVerdict('all'); setShown(PAGE); }} />
            {Object.entries(VERDICTS).filter(([v]) => counts[v]).map(([v, meta]) => (
              <Chip key={v} label={`${meta.label} (${counts[v]})`} color={verdict === v ? meta.color : 'default'}
                variant={verdict === v ? 'filled' : 'outlined'} onClick={() => { setVerdict(verdict === v ? 'all' : v); setShown(PAGE); }} />
            ))}
          </Stack>

          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5, mb: 2 }}>
            <TextField size="small" placeholder="Search items" value={query} onChange={e => { setQuery(e.target.value); setShown(PAGE); }}
              sx={{ flex: 1 }} slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }} />
            <TextField select size="small" label="Where" value={place} onChange={e => { setPlace(e.target.value); setShown(PAGE); }} sx={{ minWidth: 200 }}>
              <MenuItem value="carried">Bags, bank and shared slots</MenuItem>
              <MenuItem value="all">Everywhere, with material storage</MenuItem>
              {places.map(p => <MenuItem key={p} value={p}>{p}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Sort by" value={sort} onChange={e => setSort(e.target.value)} sx={{ minWidth: 150 }}>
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

function ItemRow({ row }) {
  const { item } = row;
  const meta = VERDICTS[row.verdict];
  const where = Object.entries(row.where).map(([w, n]) => (Object.keys(row.where).length > 1 ? `${w} ×${n}` : w)).join(' · ');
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

function Recipes({ id, name }) {
  const [state, setState] = useState(null);
  const look = () => {
    setState('loading');
    recipesUsing(id).then(setState).catch(err => setState({ error: err.message }));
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
      {state?.error && <Typography variant="body2" color="error" sx={{ mt: 1 }}>{state.error}</Typography>}
      {state?.names && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {state.total === 0
            ? 'No crafting recipe uses it. Mystic Forge recipes aren\'t in the API, so check the wiki too.'
            : `Used in ${state.total} crafting recipe${state.total > 1 ? 's' : ''}: ${state.names.slice(0, 12).join(', ')}${state.names.length > 12 || state.total > 50 ? ', and more' : ''}.`}
        </Typography>
      )}
    </Box>
  );
}

function typeLabel(item) {
  const sub = item.details?.type;
  const t = { CraftingMaterial: 'crafting material', UpgradeComponent: 'upgrade', MiniPet: 'miniature', Gathering: 'gathering tool' }[item.type]
    || item.type.toLowerCase();
  return sub && sub !== 'Default' && sub !== 'Generic' ? `${t} (${sub.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()})` : t;
}
