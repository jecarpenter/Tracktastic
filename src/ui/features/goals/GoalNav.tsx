import { Box, Button, Chip, Collapse, List, ListItemButton, ListItemText, Paper, Stack, Tab, Tabs, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import TuneIcon from '@mui/icons-material/Tune';
import Inventory2Icon from '@mui/icons-material/Inventory2Outlined';
import HomeIcon from '@mui/icons-material/HomeOutlined';
import MapIcon from '@mui/icons-material/MapOutlined';
import BackpackIcon from '@mui/icons-material/BackpackOutlined';
import TodayIcon from '@mui/icons-material/EventAvailableOutlined';
import CollectionsIcon from '@mui/icons-material/CollectionsBookmarkOutlined';
import TrophyIcon from '@mui/icons-material/EmojiEventsOutlined';
import ProfileIcon from '@mui/icons-material/PersonOutlined';
import BuildIcon from '@mui/icons-material/ShieldOutlined';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import type { Goal, ProgressContext } from '@/domain/model';
import { goalCategory, groupGoals } from '@/domain/goals';
import { goalSummary } from '@/domain/progress';
import { buildCharacter } from '@/domain/builds';
import { useStoredState } from '../../hooks/useStoredState';
import { Progress } from '../../shared/common';
import { COLLECTIONS_VIEW, COMPLETED_VIEW, HOME_VIEW, INVENTORY_VIEW, MAP_VIEW, MATERIALS_VIEW, PROFILE_VIEW, TODAY_VIEW } from '../../views';

/** Pages that aren't a goal, in the order the navigation lists them. */
const PAGES = [
  { view: HOME_VIEW, label: 'Home', hint: '', Icon: HomeIcon },
  { view: PROFILE_VIEW, label: 'Profile', hint: 'Your characters, their gear and goals', Icon: ProfileIcon },
  { view: TODAY_VIEW, label: 'Today', hint: 'Dailies, weeklies and resets', Icon: TodayIcon },
  { view: MAP_VIEW, label: 'By map', hint: 'Everything left, map by map', Icon: MapIcon },
  { view: COLLECTIONS_VIEW, label: 'Collections', hint: 'Minis, dyes, skins and more', Icon: CollectionsIcon },
  { view: INVENTORY_VIEW, label: 'Inventory', hint: 'What to keep, and find any item', Icon: BackpackIcon },
  { view: COMPLETED_VIEW, label: 'Completed', hint: 'Every goal you\'ve finished', Icon: TrophyIcon },
];
// By map needs goals to plan; Completed appears with the first finished goal
const pagesFor = (goals: Goal[], completedCount: number) =>
  PAGES.filter(p => (p.view !== MAP_VIEW || goals.length) && (p.view !== COMPLETED_VIEW || completedCount));

interface Props {
  goals: Goal[];
  ctx: ProgressContext;
  active: string | null;
  onSelect: (view: string) => void;
  onManage: () => void;
  pausedCount: number;
  completedCount: number;
  showMaterials: boolean;
}

/** On wide screens: the column of pages (Home, Today, By map…). */
export function PageNav({ goals, active, onSelect, completedCount }: Pick<Props, 'goals' | 'active' | 'onSelect' | 'completedCount'>) {
  const pages = pagesFor(goals, completedCount);
  return (
    <Paper component="nav" aria-label="Pages" sx={{ overflow: 'hidden' }}>
      <List disablePadding>
        {pages.map(({ view, label, hint, Icon }, i) => (
          <ListItemButton key={view} selected={active === view} onClick={() => onSelect(view)}
            sx={{ py: hint ? 1.25 : 1, ...(i < pages.length - 1 && { borderBottom: 1, borderColor: 'divider' }) }}>
            <Icon fontSize="small" sx={{ mr: 1.5, color: 'primary.main' }} />
            <ListItemText primary={label} secondary={hint || undefined} slotProps={{ primary: { sx: { fontWeight: 600 } } }} sx={{ my: 0 }} />
          </ListItemButton>
        ))}
      </List>
    </Paper>
  );
}

/** Which character a build goal is for, from its gear; plain builds are for any character. */

/**
 * On wide screens: the player's tracked goals, with their progress. Account goals (legendaries,
 * mounts, collections…) come first by category; character builds sit apart, by character.
 */
export function GoalsPanel({ goals, ctx, active, onSelect, onManage, pausedCount, showMaterials }: Props) {
  const [collapsed, setCollapsed] = useStoredState<Record<string, boolean>>('collapsedCategories', {});
  const account = goals.filter(g => goalCategory(g) !== 'Builds');
  const builds = goals.filter(g => goalCategory(g) === 'Builds');
  const byCharacter = [...new Set(builds.map(g => buildCharacter(g) || ''))]
    .sort((x, y) => (!x ? 1 : !y ? -1 : x.localeCompare(y)))
    .map(who => [who, builds.filter(g => (buildCharacter(g) || '') === who)] as const);

  const group = (key: string, label: string, list: Goal[], strip = '') => {
    // A group stays the way the player left it, even when it holds the open goal
    const open = !collapsed[key];
    return (
      <Box key={key}>
        <ListItemButton onClick={() => setCollapsed(c => ({ ...c, [key]: open }))} aria-expanded={open} sx={{ py: 0.5 }}>
          <ListItemText primary={`${label} (${list.length})`}
            slotProps={{ primary: { sx: { fontSize: 12, fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase', color: 'text.secondary' } } }} />
          <ExpandMoreIcon fontSize="small" sx={{ color: 'text.secondary', transition: 'transform .2s', transform: open ? 'none' : 'rotate(-90deg)' }} />
        </ListItemButton>
        <Collapse in={open}>
          {list.map(g => <GoalRow key={g.id} goal={g} ctx={ctx} active={g.id === active} onSelect={onSelect}
            // Under the character's name, "Bran Landry's Evoker gear" reads as "Evoker gear"
            name={strip && g.name.startsWith(`${strip}'s `) ? g.name.slice(strip.length + 3).replace(/^./, c => c.toUpperCase()) : g.name} />)}
        </Collapse>
      </Box>
    );
  };

  return (
    <Stack sx={{ gap: 1.5 }}>
      <Paper component="nav" aria-label="Account goals" sx={{ overflow: 'hidden' }}>
        <Box sx={{ px: 2, pt: 1.5, pb: 1, borderBottom: 1, borderColor: 'divider' }}>
          <Typography component="h2" sx={{ fontWeight: 700 }}>
            Account goals{account.length > 0 && <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}> ({account.length})</Box>}
          </Typography>
          <Typography variant="caption" color="text.secondary">Legendaries, mounts and collections, for every character</Typography>
        </Box>
        {!goals.length && (
          <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 1.5 }}>
            Nothing tracked yet. Switch goals on from Home or add them here.
          </Typography>
        )}
        <List disablePadding>
          {groupGoals(account).map(([category, list]) => group(category, category, list))}
          {showMaterials && (
            <ListItemButton selected={active === MATERIALS_VIEW} onClick={() => onSelect(MATERIALS_VIEW)} sx={{ borderTop: 1, borderColor: 'divider' }}>
              <Inventory2Icon fontSize="small" sx={{ mr: 1.5, color: 'text.secondary' }} />
              <ListItemText primary="All materials" />
            </ListItemButton>
          )}
        </List>
        <Box sx={{ p: 1.5, borderTop: 1, borderColor: 'divider' }}>
          <Button fullWidth variant="outlined" startIcon={<TuneIcon />} onClick={onManage}>Manage goals</Button>
          {pausedCount > 0 && (
            <Typography variant="caption" color="text.secondary" component="div" sx={{ textAlign: 'center', mt: 0.75 }}>
              {pausedCount} paused
            </Typography>
          )}
        </Box>
      </Paper>

      {builds.length > 0 && (
        <Paper component="nav" aria-label="Character builds" sx={theme => ({ overflow: 'hidden', boxShadow: `inset 3px 0 ${theme.palette.info.main}` })}>
          {/* The header opens the Profile page, where each character's builds and gear live */}
          <ListItemButton selected={active === PROFILE_VIEW} onClick={() => onSelect(PROFILE_VIEW)} aria-label="Character builds: open your profile"
            sx={{ display: 'block', px: 2, pt: 1.5, pb: 1, borderBottom: 1, borderColor: 'divider' }}>
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
              <BuildIcon fontSize="small" sx={{ color: 'info.main' }} />
              <Typography component="h2" sx={{ fontWeight: 700 }}>
                Character builds <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>({builds.length})</Box>
              </Typography>
              <ChevronRightIcon fontSize="small" sx={{ ml: 'auto', color: 'text.secondary' }} />
            </Stack>
            <Typography variant="caption" color="text.secondary">Gear and unlocks for one character · see them all on your profile</Typography>
          </ListItemButton>
          <List disablePadding>
            {byCharacter.map(([who, list]) => group(`build:${who}`, who || 'Any character', list, who))}
          </List>
        </Paper>
      )}
    </Stack>
  );
}

function GoalRow({ goal: g, name, ctx, active, onSelect }: { goal: Goal; name: string; ctx: ProgressContext; active: boolean; onSelect: (view: string) => void }) {
  const s = goalSummary(ctx, g);
  return (
    <ListItemButton selected={active} onClick={() => onSelect(g.id)} sx={{ display: 'block', py: 1.25 }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
        <ListItemText primary={name} slotProps={{ primary: { noWrap: true, sx: { fontWeight: 600 } } }} sx={{ my: 0, minWidth: 0 }} />
        {/* A finished goal waits for its Complete button: say so */}
        <Box component="span" sx={{ fontSize: 12, fontVariantNumeric: 'tabular-nums', flex: 'none', ...(s.pct >= 100 ? { color: 'success.main', fontWeight: 700 } : { color: 'text.secondary' }) }}>
          {s.pct >= 100 ? '✓ Ready' : `${s.pct}%`}
        </Box>
      </Stack>
      <Box sx={{ mt: 0.75 }}><Progress value={s.pct} max={100} height={5} /></Box>
    </ListItemButton>
  );
}

/** On phones: every page and goal as scrollable tabs. */
export function MobileNav({ goals, active, onSelect, onManage, showMaterials, completedCount }: Props) {
  const ordered = groupGoals(goals).flatMap(([, list]) => list);
  // A completed goal's page has no tab of its own, so it shows under Completed
  const tabs = [...pagesFor(goals, completedCount).map(p => p.view), ...ordered.map(g => g.id), ...(showMaterials ? [MATERIALS_VIEW] : [])];
  const value = active && tabs.includes(active) ? active : completedCount ? COMPLETED_VIEW : false;
  return (
    <Stack direction="row" sx={{ alignItems: 'center', borderBottom: 1, borderColor: 'divider' }}>
      <Tabs value={value} onChange={(_, v: string) => onSelect(v)} variant="scrollable" allowScrollButtonsMobile sx={{ flex: 1, minWidth: 0 }}>
        {pagesFor(goals, completedCount).map(p => <Tab key={p.view} value={p.view} label={p.label} />)}
        {ordered.map(g => <Tab key={g.id} value={g.id} label={g.name} />)}
        {showMaterials && <Tab value={MATERIALS_VIEW} label="Materials" />}
      </Tabs>
      <Chip icon={<TuneIcon />} label="Manage" onClick={onManage} color="primary" variant="outlined" sx={{ ml: 1, flex: 'none' }} />
    </Stack>
  );
}
