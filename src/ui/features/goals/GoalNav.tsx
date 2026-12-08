import { Box, Button, Chip, Collapse, List, ListItemButton, ListItemText, Paper, Stack, Tab, Tabs, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import TuneIcon from '@mui/icons-material/Tune';
import Inventory2Icon from '@mui/icons-material/Inventory2Outlined';
import HomeIcon from '@mui/icons-material/HomeOutlined';
import MapIcon from '@mui/icons-material/MapOutlined';
import BackpackIcon from '@mui/icons-material/BackpackOutlined';
import type { Goal, ProgressContext } from '@/domain/model';
import { groupGoals } from '@/domain/goals';
import { goalSummary } from '@/domain/progress';
import { useStoredState } from '../../hooks/useStoredState';
import { Progress } from '../../shared/common';
import { HOME_VIEW, INVENTORY_VIEW, MAP_VIEW, MATERIALS_VIEW } from '../../views';


/** Sidebar on wide screens, scrollable tabs on phones. */
interface Props {
  goals: Goal[];
  ctx: ProgressContext;
  active: string | null;
  onSelect: (view: string) => void;
  onManage: () => void;
  pausedCount: number;
  showMaterials: boolean;
}

export default function GoalNav({ goals, ctx, active, onSelect, onManage, pausedCount, showMaterials }: Props) {
  const [collapsed, setCollapsed] = useStoredState<Record<string, boolean>>('collapsedCategories', {});
  const ordered = groupGoals(goals).flatMap(([, list]) => list);
  return (
    <>
      <Paper component="nav" sx={{ display: { xs: 'none', md: 'block' }, position: 'sticky', top: 80, overflow: 'hidden' }}>
        <List disablePadding>
          <ListItemButton selected={active === HOME_VIEW} onClick={() => onSelect(HOME_VIEW)} sx={{ borderBottom: 1, borderColor: 'divider', py: 1 }}>
            <HomeIcon fontSize="small" sx={{ mr: 1.5, color: 'primary.main' }} />
            <ListItemText primary="Home" slotProps={{ primary: { sx: { fontWeight: 600 } } }} sx={{ my: 0 }} />
          </ListItemButton>
          <ListItemButton selected={active === MAP_VIEW} onClick={() => onSelect(MAP_VIEW)} sx={{ borderBottom: 1, borderColor: 'divider', py: 1.25 }}>
            <MapIcon fontSize="small" sx={{ mr: 1.5, color: 'primary.main' }} />
            <ListItemText primary="By map" secondary="Everything left, map by map" slotProps={{ primary: { sx: { fontWeight: 600 } } }} sx={{ my: 0 }} />
          </ListItemButton>
          <ListItemButton selected={active === INVENTORY_VIEW} onClick={() => onSelect(INVENTORY_VIEW)} sx={{ borderBottom: 1, borderColor: 'divider', py: 1.25 }}>
            <BackpackIcon fontSize="small" sx={{ mr: 1.5, color: 'primary.main' }} />
            <ListItemText primary="Inventory" secondary="What to keep and what can go" slotProps={{ primary: { sx: { fontWeight: 600 } } }} sx={{ my: 0 }} />
          </ListItemButton>
          {groupGoals(goals).map(([category, list]) => {
            // A category folds away unless it holds the open goal
            const open = !collapsed[category] || list.some(g => g.id === active);
            return (
              <Box key={category}>
                <ListItemButton onClick={() => setCollapsed(c => ({ ...c, [category]: open }))} aria-expanded={open} sx={{ py: 0.5 }}>
                  <ListItemText primary={`${category} (${list.length})`}
                    slotProps={{ primary: { sx: { fontSize: 12, fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase', color: 'text.secondary' } } }} />
                  <ExpandMoreIcon fontSize="small" sx={{ color: 'text.secondary', transition: 'transform .2s', transform: open ? 'none' : 'rotate(-90deg)' }} />
                </ListItemButton>
                <Collapse in={open}>
                  {list.map(g => {
                    const s = goalSummary(ctx, g);
                    return (
                      <ListItemButton key={g.id} selected={g.id === active} onClick={() => onSelect(g.id)} sx={{ display: 'block', py: 1.25 }}>
                        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
                          <ListItemText primary={g.name} slotProps={{ primary: { noWrap: true, sx: { fontWeight: 600 } } }} sx={{ my: 0, minWidth: 0 }} />
                          <Box component="span" sx={{ fontSize: 12, color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{s.pct}%</Box>
                        </Stack>
                        <Box sx={{ mt: 0.75 }}><Progress value={s.pct} max={100} height={5} /></Box>
                      </ListItemButton>
                    );
                  })}
                </Collapse>
              </Box>
            );
          })}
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

      <Stack direction="row" sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center', borderBottom: 1, borderColor: 'divider' }}>
        <Tabs value={active || false} onChange={(_, v: string) => onSelect(v)} variant="scrollable" allowScrollButtonsMobile sx={{ flex: 1, minWidth: 0 }}>
          <Tab value={HOME_VIEW} label="Home" />
          <Tab value={MAP_VIEW} label="By map" />
          <Tab value={INVENTORY_VIEW} label="Inventory" />
          {ordered.map(g => <Tab key={g.id} value={g.id} label={g.name} />)}
          {showMaterials && <Tab value={MATERIALS_VIEW} label="Materials" />}
        </Tabs>
        <Chip icon={<TuneIcon />} label="Manage" onClick={onManage} color="primary" variant="outlined" sx={{ ml: 1, flex: 'none' }} />
      </Stack>
    </>
  );
}
