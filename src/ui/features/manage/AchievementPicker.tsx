import { useMemo, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, DialogActions, DialogContent, InputAdornment, LinearProgress, List, ListItemButton,
  ListItemIcon, ListItemText, MenuItem, Stack, TextField, Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import type { TrackedEntry } from '@/domain/model';
import { newCustomGoal } from '@/domain/goals';
import type { AchievementCategory, IndexedAchievement } from '@/application/catalogs';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';

const MAX_RESULTS = 200;

/** Build a goal from any achievements: browse by category or search them all. */
export default function AchievementPicker({ onAdd }: { onAdd: (entry: TrackedEntry) => void }) {
  const { catalogs } = useServices();
  const [indexProgress, setIndexProgress] = useState(0);
  const { data: catalog, error: catalogError } = useLoad(catalogs.achievementCatalog, []);
  const { data: index, error: indexError } = useLoad(() => catalogs.achievementIndex(setIndexProgress), []);
  const error = catalogError || indexError;

  const [pickedGroup, setGroupId] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(() => new Map<number, IndexedAchievement>());
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);

  // Start on Collections until the player picks a group
  const groupId = pickedGroup || catalog?.groups.find(x => x.name === 'Collections')?.id || catalog?.groups[0]?.id || '';
  const categoryName = (a: { category?: number }) => (a.category != null ? catalog?.categories[a.category]?.name : undefined);
  const group = catalog?.groups.find(g => g.id === groupId);
  const categories = (group?.categories || []).map(id => catalog!.categories[id]).filter(c => c?.achievements.length);

  const q = query.trim().toLowerCase();
  const results = useMemo(() => {
    if (!index || !catalog) return [];
    if (q) return index.filter(a => a.name.toLowerCase().includes(q) || catalog.categories[a.category]?.name.toLowerCase().includes(q));
    if (categoryId != null) {
      const byId = new Map(index.filter(a => a.category === categoryId).map(a => [a.id, a]));
      return catalog.categories[categoryId].achievements.map(id => byId.get(id)).filter((a): a is IndexedAchievement => !!a);
    }
    return [];
  }, [index, q, categoryId, catalog]);

  const toggle = (a: IndexedAchievement) => setSelected(prev => {
    const next = new Map(prev);
    if (next.has(a.id)) next.delete(a.id); else next.set(a.id, a);
    return next;
  });
  const pickCategory = (c: AchievementCategory) => {
    setCategoryId(c.id);
    setQuery('');
    if (!nameTouched) setName(c.name);
  };
  const selectAllShown = () => setSelected(prev => {
    const next = new Map(prev);
    results.slice(0, MAX_RESULTS).forEach(a => next.set(a.id, a));
    return next;
  });
  const create = () => {
    onAdd(newCustomGoal(name, [...selected.values()], categoryName));
    setSelected(new Map());
    setName('');
    setNameTouched(false);
  };

  return (
    <>
      <DialogContent sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2, pt: '16px !important', minHeight: 0 }}>
        {error && <Alert severity="error" sx={{ mb: 1 }}>Could not load achievements from the GW2 API: {error}</Alert>}

        <Box sx={{ width: { md: 260 }, flex: 'none', display: 'flex', flexDirection: 'column', minHeight: 0, gap: 1 }}>
          <TextField select size="small" label="Achievement group" value={catalog ? groupId : ''}
            onChange={e => { setGroupId(e.target.value); setCategoryId(null); }}>
            {(catalog?.groups || []).map(g => <MenuItem key={g.id} value={g.id}>{g.name}</MenuItem>)}
          </TextField>
          <List dense sx={{ overflowY: 'auto', maxHeight: { xs: 180, md: 'none' }, flex: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            {categories.map(c => (
              <ListItemButton key={c.id} selected={!q && c.id === categoryId} onClick={() => pickCategory(c)}>
                <ListItemText primary={c.name} secondary={`${c.achievements.length} achievements`} />
              </ListItemButton>
            ))}
          </List>
        </Box>

        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, gap: 1 }}>
          <TextField
            size="small" placeholder="Search every achievement, e.g. Skyscale, Griffon, Legendary" value={query}
            onChange={e => setQuery(e.target.value)}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
          />
          {!index && !error && (
            <Box>
              <Typography variant="body2" color="text.secondary">Indexing achievements (first time only)…</Typography>
              <LinearProgress variant="determinate" value={indexProgress * 100} sx={{ mt: 0.5 }} />
            </Box>
          )}
          {index && (
            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
              <Typography variant="body2" color="text.secondary">
                {q
                  ? `${results.length} match${results.length === 1 ? '' : 'es'}${results.length > MAX_RESULTS ? `, showing ${MAX_RESULTS}` : ''}`
                  : categoryId != null ? catalog?.categories[categoryId]?.name : 'Pick a category or search'}
              </Typography>
              {results.length > 0 && <Button size="small" onClick={selectAllShown}>Select all shown</Button>}
            </Stack>
          )}
          <List dense sx={{ overflowY: 'auto', flex: 1, minHeight: 200, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            {results.slice(0, MAX_RESULTS).map(a => (
              <ListItemButton key={a.id} onClick={() => toggle(a)} sx={{ alignItems: 'flex-start' }}>
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <Checkbox edge="start" size="small" checked={selected.has(a.id)} tabIndex={-1} disableRipple />
                </ListItemIcon>
                <ListItemText primary={a.name} secondary={<>{q && <b>{categoryName(a)} · </b>}{a.requirement}</>} />
              </ListItemButton>
            ))}
          </List>
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, borderTop: 1, borderColor: 'divider', flexWrap: 'wrap', gap: 1 }}>
        <TextField size="small" label="Goal name" value={name} sx={{ flex: '1 1 220px' }}
          onChange={e => { setName(e.target.value); setNameTouched(true); }} />
        <Typography variant="body2" color="text.secondary" sx={{ mx: 1 }}>{selected.size} selected</Typography>
        <Button onClick={() => setSelected(new Map())} disabled={!selected.size}>Clear</Button>
        <Button variant="contained" onClick={create} disabled={!selected.size}>Add to my goals</Button>
      </DialogActions>
    </>
  );
}
