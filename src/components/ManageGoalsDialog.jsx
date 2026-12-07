import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Autocomplete, Avatar, Box, Button, Card, CardActionArea, CardActions, CardContent, Checkbox, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, IconButton, InputAdornment, LinearProgress, List, ListItem, ListItemButton, ListItemIcon, ListItemText,
  MenuItem, Stack, Switch, Tab, Tabs, TextField, Tooltip, Typography, useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { FEATURED_GOALS } from '../data';
import { loadAchievementIndex, loadCatalog } from '../catalog';
import { groupGoals, newCustomGoal } from '../goals';
import { loadUnlockCatalog, newUnlockGoal } from '../unlocks';
import { isTwoHanded, weaponSetCount, PROFESSIONS, ruleLabel, specExpansion, weaponNeeds, weaponOptions } from '../builds';
import { goalOwned, goalSummary } from '../progress';
import { OwnedChip, Progress } from './common';

const MAX_RESULTS = 200;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The player's goal list (with a tracking switch on each), plus the two ways to add more. */
export default function ManageGoalsDialog({ open, tab, onTab, onClose, goals, ctx, onAdd, onPause, onRemove, onOpen }) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('md'));

  return (
    <Dialog open={open} onClose={onClose} fullScreen={fullScreen} fullWidth maxWidth="md"
      slotProps={{ paper: { sx: { height: { md: '85vh' } } } }}>
      <DialogTitle sx={{ pr: 6 }}>
        Manage goals
        <IconButton aria-label="Close" onClick={onClose} sx={{ position: 'absolute', right: 8, top: 8 }}><CloseIcon /></IconButton>
      </DialogTitle>
      <Tabs value={tab} onChange={(_, v) => onTab(v)} variant="scrollable" sx={{ px: 3, borderBottom: 1, borderColor: 'divider' }}>
        <Tab value="mine" label={`My goals (${goals.length})`} />
        <Tab value="featured" label="Add featured" />
        <Tab value="kit" label="Build kit" />
        <Tab value="build" label="Build your own" />
      </Tabs>
      {tab === 'mine' && <MyGoals goals={goals} ctx={ctx} onPause={onPause} onRemove={onRemove} onOpen={onOpen} onBrowse={() => onTab('featured')} />}
      {tab === 'featured' && <Featured goals={goals} onAdd={onAdd} />}
      {tab === 'kit' && <BuildKit open={open} onAdd={onAdd} />}
      {tab === 'build' && <Builder open={open} onAdd={onAdd} />}
    </Dialog>
  );
}

function MyGoals({ goals, ctx, onPause, onRemove, onOpen, onBrowse }) {
  const tracking = goals.filter(g => !g.paused).length;
  if (!goals.length) {
    return (
      <DialogContent sx={{ textAlign: 'center', py: 6 }}>
        <Typography color="text.secondary" sx={{ mb: 2 }}>You haven't added any goals yet.</Typography>
        <Button variant="contained" onClick={onBrowse}>Browse featured goals</Button>
      </DialogContent>
    );
  }
  return (
    <DialogContent>
      <Typography color="text.secondary" sx={{ mb: 1.5 }}>
        Tracking {tracking} of {goals.length}. Paused goals keep their progress but stay out of the sidebar, By map and
        materials until you switch them back on.
      </Typography>
      {groupGoals(goals).map(([category, list]) => (
      <Box key={category} sx={{ mb: 2 }}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
        <Typography variant="overline" component="h3" color="text.secondary" sx={{ fontWeight: 700 }}>
          {category} · {list.filter(g => !g.paused).length}/{list.length} tracked
        </Typography>
        <Button size="small" onClick={() => {
          const allOn = list.every(g => !g.paused);
          list.forEach(g => onPause(g.id, allOn));
        }}>
          {list.every(g => !g.paused) ? 'Pause all' : 'Track all'}
        </Button>
      </Stack>
      <List disablePadding sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
        {list.map((g, i) => {
          const s = goalSummary(ctx, g);
          return (
            <ListItem key={g.id} divider={i < list.length - 1} sx={{ gap: 2, opacity: g.paused ? 0.6 : 1 }}>
              <Switch checked={!g.paused} onChange={e => onPause(g.id, !e.target.checked)}
                slotProps={{ input: { 'aria-label': `Track ${g.name}` } }} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: 600 }} noWrap>
                  {g.name}{goalOwned(ctx, g) && <OwnedChip />}
                </Typography>
                <Typography variant="body2" color="text.secondary" noWrap>
                  {g.paused ? 'Paused' : 'Tracking'} · {g.subtitle || plural(s.total, 'achievement')}
                </Typography>
                <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mt: 0.5, maxWidth: 320 }}>
                  <Box sx={{ flex: 1 }}><Progress value={s.pct} max={100} height={5} /></Box>
                  <Typography variant="caption" color="text.secondary">{s.pct}%</Typography>
                </Stack>
              </Box>
              {!g.paused && <Button size="small" onClick={() => onOpen(g.id)} sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>Open</Button>}
              <Tooltip title="Remove from my goals">
                <IconButton aria-label={`Remove ${g.name}`} onClick={() => onRemove(g)}><DeleteIcon /></IconButton>
              </Tooltip>
            </ListItem>
          );
        })}
      </List>
      </Box>
      ))}
    </DialogContent>
  );
}

const FEATURED_KINDS = [...new Set(FEATURED_GOALS.map(g => g.kind))];
const PREVIEW = 3;

function Featured({ goals, onAdd }) {
  const trackedIds = new Set(goals.map(t => t.id));
  const [kindFilter, setKind] = useState(null);
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(() => new Set());
  const toggle = k => setExpanded(prev => {
    const next = new Set(prev);
    if (next.has(k)) next.delete(k); else next.add(k);
    return next;
  });
  const q = query.trim().toLowerCase();
  const shown = FEATURED_GOALS.filter(g => (!kindFilter || g.kind === kindFilter)
    && (!q || g.name.toLowerCase().includes(q) || g.subtitle.toLowerCase().includes(q)));
  const kinds = FEATURED_KINDS.filter(k => shown.some(g => g.kind === k));
  return (
    <DialogContent>
      <Typography color="text.secondary">
        Ready-made goals built from the game's own collections, with unlock steps and materials where we have them.
      </Typography>
      <TextField
        size="small" fullWidth placeholder="Search, e.g. greatsword, Gen 2, raids" value={query} sx={{ mt: 2 }}
        onChange={e => setQuery(e.target.value)}
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
      />
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
        <Chip label="All" color={kindFilter ? 'default' : 'primary'} variant={kindFilter ? 'outlined' : 'filled'} onClick={() => setKind(null)} />
        {FEATURED_KINDS.map(k => (
          <Chip key={k} label={`${k} (${FEATURED_GOALS.filter(g => g.kind === k).length})`}
            color={kindFilter === k ? 'primary' : 'default'} variant={kindFilter === k ? 'filled' : 'outlined'}
            onClick={() => setKind(kindFilter === k ? null : k)} />
        ))}
      </Stack>
      {!shown.length && <Typography color="text.secondary" sx={{ mt: 3 }}>No featured goals match “{query}”.</Typography>}
      {kinds.map(kind => {
        const all = shown.filter(g => g.kind === kind);
        // Each category starts at 3 cards plus a "show more" card, unless the player is searching or filtering
        const full = !!q || !!kindFilter || expanded.has(kind) || all.length <= PREVIEW + 1;
        const list = full ? all : all.slice(0, PREVIEW);
        return (
        <Box key={kind}>
          <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mt: 2.5, mb: 1 }}>
            <Typography variant="overline" component="h3" color="text.secondary" sx={{ fontWeight: 700 }}>
              {kind} ({all.length})
            </Typography>
            {expanded.has(kind) && !q && !kindFilter && <Button size="small" onClick={() => toggle(kind)}>Show less</Button>}
          </Stack>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            {list.map(g => {
              const isTracked = trackedIds.has(g.id);
              return (
                <Card key={g.id} sx={{ display: 'flex', flexDirection: 'column' }}>
                  <CardContent sx={{ flex: 1 }}>
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>{g.name}</Typography>
                    <Typography variant="body2" color="text.secondary">{g.subtitle}</Typography>
                    <Stack direction="row" sx={{ mt: 1.5, flexWrap: 'wrap', gap: 1 }}>
                      {g.sections.length > 0 && <Chip size="small" label={plural(g.sections.flatMap(s => s.achievements).length, 'achievement')} />}
                      {g.steps && <Chip size="small" label={`${g.steps.length} steps`} />}
                      {g.kind === 'Masteries' && <Chip size="small" label={plural(g.unlocks.length, 'track')} />}
                      {g.unlocks?.some(u => u.kind === 'mastery') && <Chip size="small" label={plural(g.unlocks.reduce((n, u) => n + (u.levels || 0), 0), 'mastery level')} />}
                      {g.unlocks?.some(u => u.kind === 'craft') && <Chip size="small" label={plural(g.unlocks.filter(u => u.kind === 'craft').length, 'discipline')} />}
                      {g.unlocks?.some(u => u.kind === 'item') && !g.build && <Chip size="small" label={plural(g.unlocks.filter(u => u.kind === 'item').length, 'gift')} />}
                      {g.wardrobe && <Chip size="small" label="Wardrobe collection" />}
                      {g.materials && <Chip size="small" label={`${g.materials.length} materials`} />}
                    </Stack>
                  </CardContent>
                  <CardActions sx={{ px: 2, pb: 2 }}>
                    <Button variant={isTracked ? 'outlined' : 'contained'} disabled={isTracked}
                      onClick={() => onAdd({ id: g.id, type: 'featured' })}>
                      {isTracked ? 'In your goals' : 'Add to my goals'}
                    </Button>
                  </CardActions>
                </Card>
              );
            })}
            {!full && (
              <Card variant="outlined" sx={{ borderStyle: 'dashed', display: 'flex' }}>
                <CardActionArea onClick={() => toggle(kind)} sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <ExpandMoreIcon color="primary" />
                  <Typography sx={{ fontWeight: 700 }} color="primary">Show {all.length - PREVIEW} more</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
                    {all.slice(PREVIEW, PREVIEW + 3).map(g => g.name).join(', ')}{all.length > PREVIEW + 3 ? '…' : ''}
                  </Typography>
                </CardActionArea>
              </Card>
            )}
          </Box>
        </Box>
        );
      })}
    </DialogContent>
  );
}

/** A weapon slot that only offers what the profession can hold in that hand, with what each one needs. */
function WeaponPick({ label, profession, elite, hand, value, onChange, disabled, placeholder }) {
  const options = weaponOptions(profession, hand);
  const needs = o => (o.rule === elite ? `Comes with ${elite}` : o.rule !== 'yes' && !['SotO', 'JW'].includes(o.rule)
    ? `${o.rule} weapon · needs ${o.rule} or Weaponmaster Training` : ruleLabel(o.rule));
  return (
    <TextField select label={label} value={disabled ? '' : value} onChange={e => onChange(e.target.value)} disabled={disabled}
      sx={{ flex: 1 }} slotProps={{ select: { displayEmpty: !!placeholder, renderValue: v => v || placeholder || '' }, inputLabel: { shrink: !!(value || placeholder) } }}>
      <MenuItem value=""><em>None</em></MenuItem>
      {options.map(o => (
        <MenuItem key={o.weapon} value={o.weapon} sx={{ display: 'block' }}>
          {o.weapon}{o.two && hand === 'main' ? ' (two-handed)' : ''}
          {needs(o) && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{needs(o)}</Typography>}
        </MenuItem>
      ))}
    </TextField>
  );
}

/** Pick the relics, elite specs and consumables a build needs, as one goal. */
function BuildKit({ open, onAdd }) {
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [relics, setRelics] = useState([]);
  const [profession, setProfession] = useState('');
  const [elite, setElite] = useState('');
  const [sets, setSets] = useState([['', ''], ['', '']]);
  const [consumables, setConsumables] = useState([]);
  const [need, setNeed] = useState(50);

  useEffect(() => {
    if (open) loadUnlockCatalog().then(setCatalog).catch(e => setError(e.message));
  }, [open]);

  const elites = (catalog?.specs || []).filter(s => s.profession === profession);
  const eliteSpec = elites.find(s => s.name === elite);
  const build = profession ? { profession, elite: elite || null, sets } : null;
  const needs = build ? weaponNeeds(build) : {};
  const pickProfession = p => { setProfession(p); setElite(''); setSets([['', ''], ['', '']]); };
  const setWeapon = (i, hand, w) => setSets(prev => prev.map((s, n) => {
    if (n !== i) return s;
    // A two-hander fills both hands
    return hand === 0 ? [w, isTwoHanded(w) ? '' : s[1]] : [s[0], w];
  }));

  const count = relics.length + consumables.length + (profession ? 1 : 0);
  const create = () => {
    onAdd(newUnlockGoal(name, { relics, specs: eliteSpec ? [eliteSpec] : [], consumables, build }, need));
    setName(''); setRelics([]); pickProfession(''); setConsumables([]);
  };

  const option = (props, o, secondary) => {
    const { key, ...rest } = props;
    return (
      <li key={key} {...rest}>
        <Stack direction="row" sx={{ gap: 1.5, alignItems: 'center', width: '100%' }}>
          <Avatar src={o.icon} alt="" variant="rounded" sx={{ width: 28, height: 28, bgcolor: 'transparent' }} />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{o.name}</Typography>
            {secondary && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{secondary}</Typography>}
          </Box>
        </Stack>
      </li>
    );
  };

  return (
    <>
      <DialogContent sx={{ pt: '16px !important' }}>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Put a build together and Tracktastic checks everything it needs: a character of that profession, the elite
          specialization trained, every weapon usable, the relic unlocked, and enough food and utility.
        </Typography>
        {error && <Alert severity="error" sx={{ mb: 2 }}>Could not load unlocks from the GW2 API: {error}</Alert>}
        {!catalog && !error && <LinearProgress sx={{ mb: 2 }} />}
        <Stack sx={{ gap: 2.5 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2 }}>
            <TextField select label="Profession" value={profession} onChange={e => pickProfession(e.target.value)} sx={{ flex: 1 }}>
              <MenuItem value=""><em>None</em></MenuItem>
              {PROFESSIONS.map(p => <MenuItem key={p} value={p}>{p}</MenuItem>)}
            </TextField>
            <TextField select label="Specialization" value={elite} onChange={e => setElite(e.target.value)} sx={{ flex: 1 }}
              disabled={!profession} helperText={eliteSpec ? specExpansion(elite)?.[1] : ' '}
              slotProps={{ select: { displayEmpty: !!profession }, inputLabel: { shrink: !!profession } }}>
              <MenuItem value="">Core {profession}</MenuItem>
              {elites.map(s => (
                <MenuItem key={s.training} value={s.name}>
                  <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
                    <Avatar src={s.icon} alt="" variant="rounded" sx={{ width: 22, height: 22, bgcolor: 'transparent' }} />
                    {s.name}
                  </Stack>
                </MenuItem>
              ))}
            </TextField>
          </Stack>
          {profession && sets.slice(0, weaponSetCount(profession)).map((set, i) => (
            <Box key={i}>
              <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
                {weaponSetCount(profession) === 1 ? `Weapons (${profession}s can't swap weapon sets)` : `Weapon set ${i + 1}`}
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, mt: 0.5 }}>
                <WeaponPick label="Main hand" profession={profession} elite={elite} hand="main" value={set[0]} onChange={w => setWeapon(i, 0, w)} />
                <WeaponPick label="Off hand" profession={profession} elite={elite} hand="off" value={set[1]} onChange={w => setWeapon(i, 1, w)}
                  disabled={isTwoHanded(set[0])} placeholder={isTwoHanded(set[0]) ? 'Two-handed' : ''} />
              </Stack>
            </Box>
          ))}
          {build && (needs.weaponmaster || needs.arsenal || needs.spear) && (
            <Alert severity="info" icon={false}>
              These weapons also need{' '}
              {[needs.weaponmaster && 'Weaponmaster Training', needs.arsenal && 'Expanded Weapon Proficiency (Astral Ward Arsenal)',
                needs.spear && 'Lowland Spear Training'].filter(Boolean).join(', ')}
              . The goal tracks {needs.weaponmaster + needs.arsenal + needs.spear === 1 ? 'it' : 'them'} too.
            </Alert>
          )}
          <Autocomplete
            multiple disableCloseOnSelect options={catalog?.relics || []} value={relics} onChange={(_, v) => setRelics(v)}
            groupBy={o => o.set} getOptionLabel={o => o.name} isOptionEqualToValue={(a, b) => a.key === b.key}
            renderOption={(props, o) => option(props, o, o.effect || o.hint)}
            renderInput={p => <TextField {...p} label="Relic" placeholder="Search relics" />}
          />
          <Autocomplete
            multiple disableCloseOnSelect options={catalog?.consumables || []} value={consumables} onChange={(_, v) => setConsumables(v)}
            groupBy={o => o.group} getOptionLabel={o => o.name} isOptionEqualToValue={(a, b) => a.id === b.id}
            renderOption={(props, o) => option(props, o, o.effect)}
            renderInput={p => <TextField {...p} label="Food and utility" placeholder="Search food and utility" />}
          />
          {consumables.length > 0 && (
            <TextField size="small" type="number" label="Keep this many of each" value={need} sx={{ width: 200 }}
              helperText="You can change it per item later" slotProps={{ htmlInput: { min: 1 } }}
              onChange={e => setNeed(Math.max(1, +e.target.value || 1))} />
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, borderTop: 1, borderColor: 'divider', flexWrap: 'wrap', gap: 1 }}>
        <TextField size="small" label="Goal name" placeholder="e.g. Power Willbender" value={name} sx={{ flex: '1 1 220px' }}
          onChange={e => setName(e.target.value)} />
        <Typography variant="body2" color="text.secondary" sx={{ mx: 1 }}>{count} picked</Typography>
        <Button variant="contained" onClick={create} disabled={!count}>Add to my goals</Button>
      </DialogActions>
    </>
  );
}

function Builder({ open, onAdd }) {
  const [catalog, setCatalog] = useState(null);
  const [index, setIndex] = useState(null);
  const [indexProgress, setIndexProgress] = useState(0);
  const [error, setError] = useState('');

  const [groupId, setGroupId] = useState('');
  const [categoryId, setCategoryId] = useState(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(() => new Map());
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    loadCatalog().then(c => {
      setCatalog(c);
      setGroupId(g => g || c.groups.find(x => x.name === 'Collections')?.id || c.groups[0]?.id);
    }).catch(e => setError(e.message));
    loadAchievementIndex(setIndexProgress).then(setIndex).catch(e => setError(e.message));
  }, [open]);

  const categoryName = a => catalog?.categories[a.category]?.name;
  const group = catalog?.groups.find(g => g.id === groupId);
  const categories = (group?.categories || []).map(id => catalog.categories[id]).filter(c => c?.achievements.length);

  const results = useMemo(() => {
    if (!index) return [];
    const q = query.trim().toLowerCase();
    if (q) return index.filter(a => a.name.toLowerCase().includes(q) || categoryName(a)?.toLowerCase().includes(q));
    if (categoryId != null) {
      const order = catalog.categories[categoryId].achievements;
      const byId = new Map(index.filter(a => a.category === categoryId).map(a => [a.id, a]));
      return order.map(id => byId.get(id)).filter(Boolean);
    }
    return [];
  }, [index, query, categoryId, catalog]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = a => setSelected(prev => {
    const next = new Map(prev);
    if (next.has(a.id)) next.delete(a.id); else next.set(a.id, a);
    return next;
  });
  const pickCategory = c => {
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
    const picks = [...selected.values()];
    onAdd(newCustomGoal(name, picks, categoryName));
    setSelected(new Map());
    setName('');
    setNameTouched(false);
  };

  return (
    <>
      <DialogContent sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2, pt: '16px !important', minHeight: 0 }}>
        {error && <Alert severity="error" sx={{ mb: 1 }}>Could not load achievements from the GW2 API: {error}</Alert>}

        <Box sx={{ width: { md: 260 }, flex: 'none', display: 'flex', flexDirection: 'column', minHeight: 0, gap: 1 }}>
          <TextField select size="small" label="Achievement group" value={groupId || ''} onChange={e => { setGroupId(e.target.value); setCategoryId(null); }}>
            {(catalog?.groups || []).map(g => <MenuItem key={g.id} value={g.id}>{g.name}</MenuItem>)}
          </TextField>
          <List dense sx={{ overflowY: 'auto', maxHeight: { xs: 180, md: 'none' }, flex: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            {categories.map(c => (
              <ListItemButton key={c.id} selected={!query && c.id === categoryId} onClick={() => pickCategory(c)}>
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
                {query.trim()
                  ? `${results.length} match${results.length === 1 ? '' : 'es'}${results.length > MAX_RESULTS ? `, showing ${MAX_RESULTS}` : ''}`
                  : categoryId != null ? catalog.categories[categoryId].name : 'Pick a category or search'}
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
                <ListItemText
                  primary={a.name}
                  secondary={<>{query.trim() && <b>{categoryName(a)} · </b>}{a.requirement}</>}
                />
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
