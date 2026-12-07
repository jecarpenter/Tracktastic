import {
  Box, Button, DialogContent, IconButton, List, ListItem, Stack, Switch, Tooltip, Typography,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import type { Goal, ProgressContext } from '@/domain/model';
import { groupGoals, plural } from '@/domain/goals';
import { goalOwned, goalSummary } from '@/domain/progress';
import { OwnedChip, Progress } from '../../shared/common';

interface Props {
  goals: Goal[];
  ctx: ProgressContext;
  onPause: (id: string, paused: boolean) => void;
  onRemove: (goal: Goal) => void;
  onOpen: (id: string) => void;
  onBrowse: () => void;
}

export default function MyGoals({ goals, ctx, onPause, onRemove, onOpen, onBrowse }: Props) {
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
      {groupGoals(goals).map(([category, list]) => {
        const allOn = list.every(g => !g.paused);
        return (
          <Box key={category} sx={{ mb: 2 }}>
            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="overline" component="h3" color="text.secondary" sx={{ fontWeight: 700 }}>
                {category} · {list.filter(g => !g.paused).length}/{list.length} tracked
              </Typography>
              <Button size="small" onClick={() => list.forEach(g => onPause(g.id, allOn))}>
                {allOn ? 'Pause all' : 'Track all'}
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
        );
      })}
    </DialogContent>
  );
}
