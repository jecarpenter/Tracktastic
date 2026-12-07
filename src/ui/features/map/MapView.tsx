import { Fragment, useMemo, useState } from 'react';
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Autocomplete, Box, Button, Chip, Dialog,
  DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, LinearProgress, List, ListItem,
  ListSubheader, Radio, RadioGroup, Stack, TextField, Tooltip, Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import EditLocationIcon from '@mui/icons-material/EditLocationAltOutlined';
import type { BitNames, Goal, ProgressContext } from '@/domain/model';
import {
  UNKNOWN_MAP, buildMatcher, locateObjectives, type MapId, type MapInfo, type MapMatcher, type MapOverrides, type Objective, type Placement,
} from '@/domain/maps';
import { countState } from '@/domain/progress';
import type { AchievementCategory } from '@/application/catalogs';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { strikeSx, TickBox } from '../../shared/celebrate';
import { WikiButton } from '../../shared/common';
import type { SetManual } from '../../types';

const HOW: Record<Placement, string | ((via: string | null) => string)> = {
  text: 'the step names this map',
  area: via => `found “${via}”`,
  achievement: 'from the achievement description',
  siblings: 'where the rest of this achievement is',
  category: 'from the achievement category',
  manual: 'set by you',
  '': '',
};

interface Props {
  goals: Goal[];
  ctx: ProgressContext;
  bitNames: BitNames;
  setManualValue: SetManual;
  overrides: MapOverrides;
  setOverride: (key: string, mapId: MapId | null) => void;
}

export default function MapView({ goals, ctx, bitNames, setManualValue, overrides, setOverride }: Props) {
  const { catalogs } = useServices();
  const [progress, setProgress] = useState(0);
  const { data: index, error } = useLoad(() => catalogs.mapIndex(setProgress), []);
  // Category names help place achievements; the view still works without them
  const { data: catalogData, error: catalogError } = useLoad(catalogs.achievementCatalog, []);
  const catalog = useMemo(() => catalogData || (catalogError ? { categories: {} } : null), [catalogData, catalogError]);
  const [hidden, setHidden] = useState(() => new Set<string>()); // goal names filtered out
  const [moving, setMoving] = useState<Objective | null>(null);

  const matcher = useMemo(() => index && buildMatcher(index), [index]);
  const categoryOf = useMemo(() => {
    const out: Record<number, string> = {};
    Object.values<AchievementCategory>(catalog?.categories || {}).forEach(c => c.achievements.forEach(id => { out[id] ??= c.name; }));
    return out;
  }, [catalog]);

  const objectives = useMemo(() => (matcher && catalog
    ? locateObjectives({ goals, ctx, bitNames, matcher, categoryName: id => categoryOf[id], overrides })
    : []), [matcher, catalog, goals, ctx, bitNames, categoryOf, overrides]);

  const visible = objectives.filter(o => o.goals.some(g => !hidden.has(g)));
  const byMap = new Map<MapId, Objective[]>();
  visible.forEach(o => { if (!byMap.has(o.mapId)) byMap.set(o.mapId, []); byMap.get(o.mapId)!.push(o); });
  const mapEntries = [...byMap.entries()].sort(([a, x], [b, y]) =>
    +(a === UNKNOWN_MAP) - +(b === UNKNOWN_MAP) || y.length - x.length);
  const known = mapEntries.filter(([id]) => id !== UNKNOWN_MAP);

  const toggleGoal = (name: string) => setHidden(prev => {
    const next = new Set(prev);
    if (next.has(name)) next.delete(name); else next.add(name);
    return next;
  });

  return (
    <Box>
      <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>By map</Typography>
      <Typography color="text.secondary">
        Everything still left across your goals, grouped by where it happens. Clear a map for every goal at once instead of backtracking.
      </Typography>

      {error && <Alert severity="error" sx={{ mt: 2 }}>Could not load map data from the GW2 API: {error}</Alert>}
      {!index && !error && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="body2" color="text.secondary">Loading the world map (first time only)…</Typography>
          <LinearProgress variant="determinate" value={progress * 100} sx={{ mt: 0.5 }} />
        </Box>
      )}

      {matcher && (
        <>
          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, mt: 2, alignItems: 'center' }}>
            {goals.map(g => (
              <Chip key={g.id} label={g.name} onClick={() => toggleGoal(g.name)}
                color={hidden.has(g.name) ? 'default' : 'primary'} variant={hidden.has(g.name) ? 'outlined' : 'filled'} />
            ))}
            <Typography variant="body2" color="text.secondary" sx={{ ml: 'auto' }}>
              {visible.length} open objective{visible.length === 1 ? '' : 's'} on {known.length} map{known.length === 1 ? '' : 's'}
            </Typography>
          </Stack>

          <Box sx={{ mt: 2 }}>
            {mapEntries.map(([mapId, list]) => (
              <MapCard key={mapId} mapId={mapId} list={list} matcher={matcher} ctx={ctx}
                setManualValue={setManualValue} onMove={setMoving} />
            ))}
            {!mapEntries.length && (
              <Alert severity="success">Nothing left on any map for the selected goals.</Alert>
            )}
          </Box>
        </>
      )}

      {moving && matcher && (
        <MoveDialog objective={moving} matcher={matcher} overrides={overrides}
          onClose={() => setMoving(null)}
          onSave={(key, mapId) => { setOverride(key, mapId); setMoving(null); }} />
      )}
    </Box>
  );
}

interface RowActions { ctx: ProgressContext; setManualValue: SetManual; onMove: (o: Objective) => void }

function MapCard({ mapId, list, matcher, ctx, setManualValue, onMove }: RowActions & { mapId: MapId; list: Objective[]; matcher: MapMatcher }) {
  const map = mapId === UNKNOWN_MAP ? undefined : matcher.mapsById[mapId];
  const perGoal: Record<string, number> = {};
  list.forEach(o => o.goals.forEach(g => { perGoal[g] = (perGoal[g] || 0) + 1; }));
  const byAch = new Map<number, Objective[]>();
  list.forEach(o => { if (!byAch.has(o.achId)) byAch.set(o.achId, []); byAch.get(o.achId)!.push(o); });

  return (
    <Accordion disableGutters sx={{ mb: 1, '&:before': { display: 'none' } }} slotProps={{ transition: { unmountOnExit: true } }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Box sx={{ width: '100%', pr: 1 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 2, alignItems: 'baseline' }}>
            <Typography sx={{ fontWeight: 700 }}>{mapId === UNKNOWN_MAP ? 'No map found' : map?.name || `Map ${mapId}`}</Typography>
            <Typography sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', flex: 'none' }} color="primary">{list.length}</Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {mapId === UNKNOWN_MAP ? 'These steps don\'t say where they happen. Use the pin button to place them on a map.' : map?.region}
          </Typography>
          <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5, mt: 1 }}>
            {Object.entries(perGoal).map(([g, n]) => <Chip key={g} size="small" variant="outlined" label={`${g} · ${n}`} />)}
          </Stack>
        </Box>
      </AccordionSummary>
      <AccordionDetails sx={{ pt: 0 }}>
        <List dense disablePadding>
          {[...byAch.values()].map(items => (
            <Fragment key={items[0].achId}>
              <ListSubheader disableSticky sx={{ px: 0, lineHeight: '32px', bgcolor: 'transparent' }}>
                {items[0].achName} <Box component="span" sx={{ fontWeight: 400 }}>· {items[0].goals.join(', ')}</Box>
              </ListSubheader>
              {items.map(o => (
                <ObjectiveRow key={o.key} o={o} ctx={ctx} setManualValue={setManualValue} onMove={onMove} />
              ))}
            </Fragment>
          ))}
        </List>
      </AccordionDetails>
    </Accordion>
  );
}

function ObjectiveRow({ o, ctx, setManualValue, onMove }: RowActions & { o: Objective }) {
  // Ticked rows leave the list, so play the tick first and save it a moment later
  const [leaving, setLeaving] = useState(false);
  const tick = () => {
    setLeaving(true);
    setTimeout(() => (o.idx == null
      ? setManualValue(`c:${o.achId}`, countState(ctx, o.achId).max)
      : setManualValue(`b:${o.achId}:${o.idx}`, true)), 600);
  };
  const h = HOW[o.how];
  const how = typeof h === 'function' ? h(o.via) : h;
  return (
    <ListItem disableGutters divider sx={{
      gap: 1, alignItems: 'center',
      transition: 'opacity .25s ease .35s', opacity: leaving ? 0.35 : 1,
    }}>
      <TickBox size="small" color="success" checked={leaving} onChange={e => e.target.checked && !leaving && tick()} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2"><Box component="span" sx={strikeSx(leaving)}>{o.name}</Box></Typography>
        {o.hint && o.hint !== o.name && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{o.hint}</Typography>}
        {how && <Typography variant="caption" color="text.disabled">Placed here: {how}</Typography>}
      </Box>
      <Tooltip title="Move to another map">
        <IconButton size="small" aria-label="Move to another map" onClick={() => onMove(o)}><EditLocationIcon fontSize="small" /></IconButton>
      </Tooltip>
      <WikiButton name={o.name} />
    </ListItem>
  );
}

type MapOption = Omit<MapInfo, 'id'> & { id: MapId };

function MoveDialog({ objective: o, matcher, overrides, onClose, onSave }: {
  objective: Objective;
  matcher: MapMatcher;
  overrides: MapOverrides;
  onClose: () => void;
  onSave: (key: string, mapId: MapId | null) => void;
}) {
  const options: MapOption[] = [{ id: UNKNOWN_MAP, name: 'No map', region: '' }, ...matcher.maps];
  const current = options.find(m => m.id === o.mapId) || null;
  const [map, setMap] = useState<MapOption | null>(current);
  const [scope, setScope] = useState<'step' | 'achievement'>(o.idx == null ? 'achievement' : 'step');
  const key = scope === 'achievement' ? `a:${o.achId}` : o.key;
  const hasOverride = overrides[o.key] != null || overrides[`a:${o.achId}`] != null;

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Move to another map</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 2 }}><b>{o.name}</b><br />{o.achName}</Typography>
        <Autocomplete
          options={options} value={map} onChange={(_, v) => setMap(v)}
          getOptionLabel={m => m.name} isOptionEqualToValue={(a, b) => a.id === b.id}
          groupBy={m => m.region || ' '}
          renderInput={params => <TextField {...params} label="Map" autoFocus />}
        />
        {o.idx != null && (
          <RadioGroup value={scope} onChange={e => setScope(e.target.value as 'step' | 'achievement')} sx={{ mt: 1 }}>
            <FormControlLabel value="step" control={<Radio size="small" />} label="Just this step" />
            <FormControlLabel value="achievement" control={<Radio size="small" />} label={`Every step of ${o.achName}`} />
          </RadioGroup>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        {hasOverride && (
          <Button color="inherit" sx={{ mr: 'auto' }} onClick={() => { onSave(o.key, null); onSave(`a:${o.achId}`, null); }}>
            Reset to automatic
          </Button>
        )}
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!map} onClick={() => map && onSave(key, map.id)}>Move</Button>
      </DialogActions>
    </Dialog>
  );
}
