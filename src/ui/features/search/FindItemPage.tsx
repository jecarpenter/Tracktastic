import { useDeferredValue, useMemo, useState } from 'react';
import {
  Alert, Box, Button, Chip, InputAdornment, LinearProgress, MenuItem, Paper, Stack, TextField, Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import PersonIcon from '@mui/icons-material/PersonOutlined';
import StorageIcon from '@mui/icons-material/Inventory2Outlined';
import type { AccountSnapshot } from '@/domain/model';
import { findItems, itemLocations, LEGENDARY_ARMORY, MATERIAL_STORAGE, type FoundItem, type ItemLocation } from '@/domain/finder';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { WikiButton } from '../../shared/common';
import { ItemIcon } from '../inventory/ItemDetails';
import { RARITY } from '../inventory/verdicts';

const SHOWN = 60;
const STORAGE = ['Bank', MATERIAL_STORAGE, 'Shared slots', LEGENDARY_ARMORY];

interface Props {
  account: AccountSnapshot | null;
  onConnect: () => void;
  /** Inside another page that has its own title. */
  embedded?: boolean;
}

/** Search every character, the bank and storage for an item, and see exactly where each one sits. */
export default function FindItemPage({ account, onConnect, embedded }: Props) {
  const services = useServices();
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState('');
  // How many results to list; back to one page whenever the search changes
  const [paging, setPaging] = useState({ key: '', shown: SHOWN });
  const deferredQuery = useDeferredValue(query);
  const searchKey = `${deferredQuery}|${place}`;
  const shown = paging.key === searchKey ? paging.shown : SHOWN;
  const setShown = (next: (n: number) => number) => setPaging({ key: searchKey, shown: next(shown) });

  const locations = useMemo(() => itemLocations(account), [account]);
  const ids = useMemo(() => [...locations.keys()], [locations]);
  const { data: items, error } = useLoad(ids.length ? () => services.loadItems(ids) : null, [account?.syncedAt?.getTime()]);

  // Characters in the account's order, then the storage areas that hold anything
  const places = useMemo(() => {
    const held = new Set([...locations.values()].flat().map(l => l.place));
    const chars = (account?.characters || []).filter(c => held.has(c.name));
    return [
      ...chars.map(c => ({ value: c.name, label: c.name, hint: `${c.level} ${c.profession}`, character: true })),
      ...STORAGE.filter(s => held.has(s)).map(s => ({ value: s, label: s, hint: '', character: false })),
    ];
  }, [account, locations]);
  const placeShown = places.some(p => p.value === place) ? place : '';
  const results = useMemo(() => (items ? findItems(locations, items, deferredQuery, placeShown) : []), [locations, items, deferredQuery, placeShown]);

  const header = (
    <Box sx={{ mb: 2 }}>
      {!embedded && <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>Find an item</Typography>}
      <Typography color="text.secondary">
        Search every character, the bank and storage, and see exactly where each item is.
      </Typography>
    </Box>
  );

  if (!account) {
    return (
      <Box>
        {header}
        <Alert severity="info" action={<Button color="inherit" onClick={onConnect}>Connect</Button>}>
          Connect your account to search its characters and storage.
        </Alert>
      </Box>
    );
  }
  if (!account.bags) {
    return (
      <Box>
        {header}
        <Alert severity="warning" action={<Button color="inherit" onClick={onConnect}>Change key</Button>}>
          This API key can't see bags or the bank. Use a key with the "inventories" and "characters" permissions.
        </Alert>
      </Box>
    );
  }

  const searching = deferredQuery.trim() || placeShown;
  return (
    <Box>
      {header}
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5, mb: 1 }}>
        <TextField
          autoFocus fullWidth size="small" placeholder="Item name, e.g. mystic clover" value={query}
          onChange={e => setQuery(e.target.value)}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
        />
        <TextField select size="small" label="Where" value={placeShown} onChange={e => setPlace(e.target.value)}
          sx={{ minWidth: { sm: 240 } }}>
          <MenuItem value="">Anywhere on the account</MenuItem>
          {places.map(p => (
            <MenuItem key={p.value} value={p.value}>
              {p.label}
              {p.hint && <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>{p.hint}</Typography>}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      {!account.equipped && (
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 1 }}>
          Gear your characters are wearing isn't included: that needs the "builds" permission on your API key.
        </Typography>
      )}

      {error && <Alert severity="error" sx={{ mt: 2 }}>Couldn't load item names: {String(error)}</Alert>}
      {!items && !error && <LinearProgress sx={{ mt: 2 }} />}

      {items && !searching && (
        <Typography color="text.secondary" sx={{ mt: 3, textAlign: 'center' }}>
          Type an item name, or pick a character to see everything it holds.
        </Typography>
      )}
      {items && searching && (
        <>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2, mb: 1 }}>
            {results.length ? `${results.length.toLocaleString()} item${results.length === 1 ? '' : 's'}` : 'Nothing on your account matches'}
            {placeShown && ` on ${placeShown}`}
            {results.length > shown && `, showing the first ${shown}`}
          </Typography>
          <Stack sx={{ gap: 1 }}>
            {results.slice(0, shown).map(f => <Result key={f.id} found={f} />)}
          </Stack>
          {results.length > shown && (
            <Box sx={{ textAlign: 'center', mt: 2 }}>
              <Button variant="outlined" onClick={() => setShown(n => n + SHOWN)}>
                Show more ({(results.length - shown).toLocaleString()} left)
              </Button>
            </Box>
          )}
        </>
      )}
    </Box>
  );
}

function Result({ found }: { found: FoundItem }) {
  const { item, total, locations } = found;
  // Group the spots by character or storage area
  const byPlace = new Map<string, ItemLocation[]>();
  locations.forEach(l => byPlace.set(l.place, [...(byPlace.get(l.place) || []), l]));

  return (
    <Paper sx={{ p: 1.5 }}>
      <Stack direction="row" sx={{ gap: 1.5, alignItems: 'flex-start' }}>
        <ItemIcon item={item} size={44} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1, flexWrap: 'wrap' }}>
            <Typography sx={{ fontWeight: 700, color: item ? RARITY[item.rarity] : undefined }}>{item?.name || `Item #${found.id}`}</Typography>
            <Typography variant="body2" color="text.secondary">×{total.toLocaleString()}</Typography>
          </Stack>
          <Stack sx={{ mt: 0.75, gap: 0.5 }}>
            {[...byPlace].map(([place, spots]) => (
              <Stack key={place} direction="row" sx={{ alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                {STORAGE.includes(place)
                  ? <StorageIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                  : <PersonIcon sx={{ fontSize: 16, color: 'primary.main' }} />}
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{place}</Typography>
                {spots.map(s => (
                  <Chip key={s.detail || place} size="small" variant="outlined" color={s.equipped ? 'primary' : 'default'}
                    label={[s.detail, s.count > 1 || !s.detail ? `×${s.count.toLocaleString()}` : ''].filter(Boolean).join(' ')} />
                ))}
              </Stack>
            ))}
          </Stack>
        </Box>
        {item && <WikiButton name={item.name} />}
      </Stack>
    </Paper>
  );
}
