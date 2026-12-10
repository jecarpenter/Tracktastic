import { useMemo, useState, type ReactNode } from 'react';
import {
  Box, Button, ButtonBase, Collapse, IconButton, InputAdornment, Link, Paper, Stack, Switch, TextField, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import TodayIcon from '@mui/icons-material/EventAvailableOutlined';
import MapIcon from '@mui/icons-material/MapOutlined';
import CollectionsIcon from '@mui/icons-material/CollectionsBookmarkOutlined';
import BackpackIcon from '@mui/icons-material/BackpackOutlined';
import type { BitNames, Goal, ProgressContext } from '@/domain/model';
import { goalCategory, groupGoals, isActive } from '@/domain/goals';
import { goalOwned, goalSummary } from '@/domain/progress';
import { goalPlan } from '@/domain/plan';
import { FEATURED_GOALS } from '@/application/goals';
import { useStoredState } from '../../hooks/useStoredState';
import { OwnedChip, Progress } from '../../shared/common';
import type { SetManual } from '../../types';
import { COLLECTIONS_VIEW, INVENTORY_VIEW, MAP_VIEW, TODAY_VIEW } from '../../views';
import GoalPage from '../goals/GoalPage';

interface Props {
  /** Every goal the player has, paused ones included. */
  goals: Goal[];
  ctx: ProgressContext;
  bitNames: BitNames;
  setManualValue: SetManual;
  accountName?: string;
  onAddGoal: () => void;
  /** Opens the list of ready-made goals. */
  onBrowse: () => void;
  onOpen: (view: string) => void;
  /** Turns tracking on or off for the given goals. */
  onTrack: (ids: string[], tracked: boolean) => void;
}

const FEATURED_IDS = new Set(FEATURED_GOALS.map(g => g.id));

/**
 * Home for a connected player or one with goals: a summary, quick links, and every goal there is
 * (the ready-made ones plus the player's own) by category, each with a tracking switch. Tracked
 * goals open in place to show their checklist.
 */
export default function GoalsOverview({ goals, ctx, bitNames, setManualValue, accountName, onAddGoal, onBrowse, onOpen, onTrack }: Props) {
  const [query, setQuery] = useState('');
  const [folded, setFolded] = useStoredState<Record<string, boolean>>('homeCategories', {});
  const [openGoals, setOpenGoals] = useState(() => new Set<string>());

  const mine = useMemo(() => new Map(goals.map(g => [g.id, g])), [goals]);
  // The ready-made goals (as the player's copy once added, which carries its dependencies), then the player's own
  const catalog = useMemo(() => [
    ...FEATURED_GOALS.map(f => mine.get(f.id) || f),
    ...goals.filter(g => !FEATURED_IDS.has(g.id)),
  ], [goals, mine]);
  const isTracked = (g: Goal) => !!mine.get(g.id) && isActive(mine.get(g.id)!);

  const tracked = goals.filter(isActive);
  const summaries = new Map(tracked.map(g => [g.id, goalSummary(ctx, g)]));
  const complete = tracked.filter(g => summaries.get(g.id)!.pct >= 100).length;
  const average = tracked.length ? Math.round(tracked.reduce((n, g) => n + summaries.get(g.id)!.pct, 0) / tracked.length) : 0;

  // Your own goals; a search looks through every goal there is, so new ones can be switched on from here
  const q = query.trim().toLowerCase();
  const shown = q
    ? catalog.filter(g => [g.name, g.subtitle, goalCategory(g)].some(t => t?.toLowerCase().includes(q)))
    : goals.filter(g => !g.completedAt); // finished goals live on the Completed page
  const toggleGoal = (id: string) => setOpenGoals(s => {
    const next = new Set(s);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return (
    <Box>
      <Paper sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, alignItems: { sm: 'center' }, justifyContent: 'space-between' }}>
          <Box>
            {accountName && (
              <Typography variant="overline" color="primary" sx={{ fontWeight: 700, lineHeight: 1.6 }} component="div">
                Welcome, {accountName.replace(/\.\d{4}$/, '')}
              </Typography>
            )}
            <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>Your goals</Typography>
            <Typography color="text.secondary" variant="body2">
              {tracked.length === 0 ? 'Nothing tracked yet.' : `${tracked.length} tracked`}
              {complete > 0 && ` · ${complete} complete`}
              
            </Typography>
          </Box>
          <Stack direction="row" sx={{ gap: 1, flex: 'none' }}>
            <Button variant="contained" startIcon={<AddIcon />} onClick={onBrowse}>Add a goal</Button>
            <Button variant="outlined" onClick={onAddGoal}>Build your own</Button>
          </Stack>
        </Stack>
        {tracked.length > 0 && (
          // One bar for everything tracked: each goal counts equally, so it's the average of their progress
          <Tooltip placement="bottom-start" title={
            <Box>{tracked.map(g => <div key={g.id}>{g.name}: {summaries.get(g.id)!.pct}%</div>)}</Box>
          }>
            <Box sx={{ mt: 2 }}>
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline', mb: 0.75 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {average >= 100 ? 'Every tracked goal is done!' : 'Toward every goal you track'}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: average >= 100 ? 'success.main' : 'primary.main' }}>
                  {average}%
                </Typography>
              </Stack>
              <Progress value={average} max={100} height={12} />
            </Box>
          </Tooltip>
        )}
      </Paper>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 1.5, mt: 2 }}>
        <QuickLink icon={<TodayIcon />} title="Today" hint="Dailies and resets" onClick={() => onOpen(TODAY_VIEW)} />
        <QuickLink icon={<MapIcon />} title="By map" hint="Plan a session" onClick={() => onOpen(MAP_VIEW)} disabled={!tracked.length} />
        <QuickLink icon={<CollectionsIcon />} title="Collections" hint="Skins, minis, dyes" onClick={() => onOpen(COLLECTIONS_VIEW)} />
        <QuickLink icon={<BackpackIcon />} title="Inventory" hint="Keep or let go" onClick={() => onOpen(INVENTORY_VIEW)} />
      </Box>

      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ alignItems: { sm: 'center' }, gap: 1.5, mt: 3, mb: 1 }}>
        <Typography variant="h6" component="h3" sx={{ fontWeight: 700, flex: 1 }}>{q ? 'Every goal' : 'Your goals by category'}</Typography>
        <TextField
          size="small" placeholder="Find more goals" value={query} onChange={e => setQuery(e.target.value)}
          sx={{ width: { sm: 320 } }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }}
        />
      </Stack>
      {q && !shown.length && <Typography color="text.secondary" sx={{ py: 3 }}>No goals match “{query}”.</Typography>}
      {!q && !goals.length && (
        <Paper sx={{ mt: 1.5, py: 4, px: 2, textAlign: 'center' }}>
          <Typography sx={{ fontWeight: 600 }}>What are you working toward?</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
            Search above for a legendary, mount or collection and switch it on, or browse everything there is.
          </Typography>
          <Button variant="contained" startIcon={<AddIcon />} onClick={onBrowse}>Browse goals</Button>
        </Paper>
      )}

      {groupGoals(shown).map(([category, list]) => {
        const on = list.filter(isTracked).length;
        // Categories start open when they hold a tracked goal; searching opens everything that matches
        const open = q ? true : folded[category] != null ? !folded[category] : on > 0;
        const all = on === list.length;
        return (
          <Paper key={category} component="section" aria-label={category} sx={{ mt: 1.5, overflow: 'hidden' }}>
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1, pr: 2, bgcolor: 'action.hover', ...(open && { borderBottom: 1, borderColor: 'divider' }) }}>
              <ButtonBase onClick={() => setFolded(f => ({ ...f, [category]: open }))} aria-expanded={open}
                sx={{ flex: 1, justifyContent: 'flex-start', gap: 1, px: 2, py: 1.25, textAlign: 'left' }}>
                <ExpandMoreIcon fontSize="small" sx={{ color: 'text.secondary', transition: 'transform .2s', transform: open ? 'none' : 'rotate(-90deg)' }} />
                <Typography component="h4" sx={{ flex: 1, fontSize: 13, fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase', color: 'text.secondary' }}>
                  {category}
                </Typography>
                <Typography variant="caption" color={on ? 'primary' : 'text.secondary'} sx={{ fontWeight: on ? 700 : 400 }}>
                  {on} of {list.length} tracked
                </Typography>
              </ButtonBase>
              <Tooltip title={all ? `Stop tracking every ${category.toLowerCase()} goal` : `Track every ${category.toLowerCase()} goal`}>
                <Switch size="small" checked={all} onChange={() => onTrack(list.map(g => g.id), !all)}
                  slotProps={{ input: { 'aria-label': `Track all ${category}` } }} />
              </Tooltip>
            </Stack>
            <Collapse in={open} unmountOnExit>
              {list.map((g, i) => (
                <GoalRow key={g.id} goal={g} first={i === 0} tracked={isTracked(g)} expanded={openGoals.has(g.id)}
                  ctx={ctx} bitNames={bitNames} setManualValue={setManualValue}
                  onExpand={() => toggleGoal(g.id)} onOpen={() => onOpen(g.id)} onTrack={on => onTrack([g.id], on)} />
              ))}
            </Collapse>
          </Paper>
        );
      })}
    </Box>
  );
}

function QuickLink({ icon, title, hint, onClick, disabled }: { icon: ReactNode; title: string; hint: string; onClick: () => void; disabled?: boolean }) {
  return (
    <Paper sx={{ overflow: 'hidden', opacity: disabled ? 0.5 : 1 }}>
      <ButtonBase onClick={onClick} disabled={disabled} sx={{ width: '100%', justifyContent: 'flex-start', gap: 1.5, p: 1.5, textAlign: 'left' }}>
        <Box sx={{ color: 'primary.main', display: 'flex' }}>{icon}</Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700, lineHeight: 1.3 }}>{title}</Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="div">{hint}</Typography>
        </Box>
      </ButtonBase>
    </Paper>
  );
}

interface RowProps {
  goal: Goal;
  first: boolean;
  tracked: boolean;
  expanded: boolean;
  ctx: ProgressContext;
  bitNames: BitNames;
  setManualValue: SetManual;
  onExpand: () => void;
  onOpen: () => void;
  onTrack: (on: boolean) => void;
}

/** One goal: name, progress when tracked, a tracking switch, and its checklist when opened. */
function GoalRow({ goal: g, first, tracked, expanded, ctx, bitNames, setManualValue, onExpand, onOpen, onTrack }: RowProps) {
  const s = tracked ? goalSummary(ctx, g) : null;
  const open = tracked && expanded;
  // Where to pick the goal up, from its plan
  const next = s && s.pct < 100 ? goalPlan(ctx, g)?.next : undefined;
  return (
    <Box sx={{ ...(!first && { borderTop: 1, borderColor: 'divider' }) }}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1, pl: 1, pr: 2, py: 1 }}>
        <IconButton size="small" onClick={onExpand} disabled={!tracked} aria-expanded={open}
          aria-label={open ? `Hide ${g.name}` : `Show ${g.name}`} sx={{ visibility: tracked ? 'visible' : 'hidden' }}>
          <ExpandMoreIcon fontSize="small" sx={{ transition: 'transform .2s', transform: open ? 'none' : 'rotate(-90deg)' }} />
        </IconButton>
        <Box sx={{ flex: 1, minWidth: 0, opacity: tracked ? 1 : 0.7 }}>
          <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1, justifyContent: 'space-between' }}>
            <Box sx={{ minWidth: 0 }}>
              {/* The name opens the goal's page; the arrow beside it opens the summary here */}
              {tracked ? (
                <Link component="button" underline="hover" color="inherit" onClick={onOpen} title={`Open ${g.name}`}
                  sx={{ fontWeight: 600, fontSize: 'inherit', textAlign: 'left', display: 'block', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {g.name}{goalOwned(ctx, g) && <OwnedChip />}
                </Link>
              ) : (
                <Typography noWrap sx={{ fontWeight: 600 }}>{g.name}</Typography>
              )}
              {g.subtitle && <Typography variant="caption" color="text.secondary" noWrap component="div">{g.subtitle}</Typography>}
            </Box>
            {s && (
              <Typography variant="body2" sx={{ flex: 'none', fontVariantNumeric: 'tabular-nums', color: s.pct >= 100 ? 'success.main' : 'text.secondary' }}>
                {s.pct}%
              </Typography>
            )}
          </Stack>
          {s && <Box sx={{ mt: 0.75 }}><Progress value={s.pct} max={100} height={6} /></Box>}
          {next && (
            <Typography variant="caption" color="text.secondary" noWrap component="div" sx={{ mt: 0.5 }}>
              Next: <Box component="span" sx={{ color: 'text.primary', fontWeight: 500 }}>{next.title}</Box>
            </Typography>
          )}
        </Box>
        <Switch checked={tracked} onChange={(_, on) => onTrack(on)} slotProps={{ input: { 'aria-label': `Track ${g.name}` } }} />
      </Stack>
      <Collapse in={open} unmountOnExit>
        <Box sx={{ px: { xs: 1.5, sm: 3 }, pb: 2, pt: 0.5, borderTop: 1, borderColor: 'divider', bgcolor: 'background.default' }}>
          <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
            <Button size="small" onClick={onOpen}>Open full page</Button>
          </Stack>
          <GoalPage goal={g} ctx={ctx} bitNames={bitNames} setManualValue={setManualValue} embedded />
        </Box>
      </Collapse>
    </Box>
  );
}
