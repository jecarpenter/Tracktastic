import { useState } from 'react';
import {
  Alert, Box, IconButton, List, ListItem, ListItemIcon, ListItemText, Menu, MenuItem, Paper, Skeleton, Stack,
  Tab, Tabs, Typography,
} from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import PauseIcon from '@mui/icons-material/PauseCircleOutlined';
import { bitState, goalOwned, goalSummary, stepState } from '../progress';
import AchievementCard from './AchievementCard';
import MaterialsTable from './MaterialsTable';
import BuildPanel from './BuildPanel';
import MasteryList from './MasteryList';
import UnlockList from './UnlockList';
import WardrobeList from './WardrobeList';
import { Burst, Confetti, strikeSx, TickBox, useCelebrate } from './celebrate';
import { OwnedChip, Progress, SectionTitle, SourceChip } from './common';

export default function GoalPage({ goal, ctx, bitNames, setManualValue, onRemove, onPause }) {
  const [view, setView] = useState(goal.build ? 'build' : 'achievements');
  const [menuEl, setMenuEl] = useState(null);
  const s = goalSummary(ctx, goal);
  // Keyed by goal so switching goals never reads as finishing one
  const finished = useCelebrate(s.pct >= 100, goal.id);
  const views = [
    goal.wardrobe && ['wardrobe', 'Collection'],
    goal.build && ['build', 'Build'],
    s.total > 0 && ['achievements', goal.only && !goal.build ?`Relics (${relicCount(ctx, goal)})` : `Achievements (${s.done}/${s.total})`],
    s.unlocksTotal > 0 && ['unlocks', `${goal.kind === 'Masteries' ? 'Masteries' : 'Unlocks'} (${s.unlocksDone}/${s.unlocksTotal})`],
    goal.steps && ['crafting', `${goal.materials ? 'Crafting' : 'Steps'} (${s.steps}/${s.stepMax})`],
    goal.materials && ['materials', 'Materials'],
  ].filter(Boolean);
  const current = views.some(([v]) => v === view) ? view : views[0]?.[0];

  return (
    <Box>
      <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>
            {goal.name}{goalOwned(ctx, goal) && <OwnedChip />}
          </Typography>
          {goal.subtitle && <Typography color="text.secondary">{goal.subtitle}</Typography>}
        </Box>
        <IconButton aria-label="Goal options" onClick={e => setMenuEl(e.currentTarget)}><MoreVertIcon /></IconButton>
        <Menu anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)}>
          <MenuItem onClick={() => { setMenuEl(null); onPause(goal); }}>
            <ListItemIcon><PauseIcon fontSize="small" /></ListItemIcon>
            <ListItemText secondary="Keeps it in your goals">Pause tracking</ListItemText>
          </MenuItem>
          <MenuItem onClick={() => { setMenuEl(null); onRemove(goal); }}>
            <ListItemIcon><DeleteIcon fontSize="small" /></ListItemIcon>
            <ListItemText>Remove from my goals</ListItemText>
          </MenuItem>
        </Menu>
      </Stack>

      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, mt: 1.5 }}>
        <Box sx={{ flex: 1 }}><Progress value={s.pct} max={100} /></Box>
        <Typography variant="body2" color={s.pct >= 100 ? 'success.main' : 'text.secondary'}
          sx={{ position: 'relative', fontVariantNumeric: 'tabular-nums', fontWeight: s.pct >= 100 ? 700 : 400 }}>
          {s.pct}%
          {finished > 0 && <Burst key={finished} size={2} />}
        </Typography>
      </Stack>
      {finished > 0 && <Confetti key={finished} />}

      {goal.note && <Alert severity="info" icon={false} sx={{ mt: 2 }}>{goal.note}</Alert>}

      {views.length > 1 && (
        <Tabs value={current} onChange={(_, v) => setView(v)} variant="scrollable" sx={{ mt: 2, borderBottom: 1, borderColor: 'divider' }}>
          {views.map(([v, label]) => <Tab key={v} value={v} label={label} />)}
        </Tabs>
      )}

      {current === 'achievements' && goal.sections.map(sec => (
        <Box key={sec.title}>
          <SectionTitle>{sec.title}</SectionTitle>
          {sec.auto && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: -0.5, mb: 1.5 }}>
              This goal depends on these achievements even though its own collections don't list them. Each card
              says what needs it. A few reward items can also be bought another way; the collection step's own note
              says so when that's the case.
            </Typography>
          )}
          {sec.achievements.map(id => (ctx.defs[id] || ctx.defsLoaded
            ? <AchievementCard key={id} id={id} ctx={ctx} bitNames={bitNames} setManualValue={setManualValue} only={goal.only?.[id]} reasons={sec.reasons?.[id]} />
            : <Skeleton key={id} variant="rounded" height={72} sx={{ mb: 1 }} />))}
        </Box>
      ))}

      {current === 'wardrobe' && <WardrobeList goal={goal} ctx={ctx} setManualValue={setManualValue} />}
      {current === 'build' &&<BuildPanel goal={goal} ctx={ctx} bitNames={bitNames} />}
      {current === 'unlocks' && (goal.kind === 'Masteries'
        ? <MasteryList goal={goal} ctx={ctx} setManualValue={setManualValue} />
        : <UnlockList goal={goal} ctx={ctx} setManualValue={setManualValue} />)}
      {current === 'crafting' && <CraftingSteps goal={goal} ctx={ctx} setManualValue={setManualValue} />}
      {current === 'materials' && <Box sx={{ mt: 2 }}><MaterialsTable goals={[goal]} ctx={ctx} /></Box>}
    </Box>
  );
}

function relicCount(ctx, goal) {
  const picks = Object.entries(goal.only).flatMap(([ach, bits]) => bits.map(b => bitState(ctx, +ach, b)));
  return `${picks.filter(Boolean).length}/${picks.length}`;
}

function CraftingSteps({ goal, ctx, setManualValue }) {
  return (
    <Paper sx={{ mt: 2 }}>
      <List disablePadding>
        {goal.steps.map((step, i) => {
          const [id, name, detail] = step;
          const src = stepState(ctx, goal, step);
          return (
            <ListItem key={id} divider={i < goal.steps.length - 1} sx={{ alignItems: 'flex-start', gap: 1 }}>
              <TickBox
                edge="start" size="small" color="success" sx={{ mt: -0.5 }}
                checked={!!src} disabled={src === 'api'}
                title={src === 'api' ? 'Found in your inventory' : undefined}
                onChange={e => setManualValue(`s:${goal.id}:${id}`, e.target.checked)}
              />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography><Box component="span" sx={strikeSx(!!src)}>{name}</Box></Typography>
                <Typography variant="body2" color="text.secondary">{detail}</Typography>
              </Box>
              <SourceChip source={src} />
            </ListItem>
          );
        })}
      </List>
    </Paper>
  );
}
