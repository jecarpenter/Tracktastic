import { Box, Button, Link, Paper, Stack, Switch, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import type { Goal, ProgressContext } from '@/domain/model';
import { groupGoals, plural } from '@/domain/goals';
import { goalOwned, goalSummary } from '@/domain/progress';
import { OwnedChip, Progress } from '../../shared/common';

interface Props {
  /** Every goal, paused ones included. */
  goals: Goal[];
  ctx: ProgressContext;
  accountName?: string;
  onAddGoal: () => void;
  onOpen: (id: string) => void;
  /** Turns tracking on or off for the given goals. */
  onTrack: (ids: string[], tracked: boolean) => void;
}

/** All goals with their progress, grouped by category, each with a tracking switch. */
export default function GoalsOverview({ goals, ctx, accountName, onAddGoal, onOpen, onTrack }: Props) {
  const tracked = goals.filter(g => !g.paused);
  const summaries = new Map(goals.map(g => [g.id, goalSummary(ctx, g)]));
  const complete = goals.filter(g => summaries.get(g.id)!.pct >= 100).length;
  const average = tracked.length ? Math.round(tracked.reduce((n, g) => n + summaries.get(g.id)!.pct, 0) / tracked.length) : 0;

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
              {goals.length === 0 ? 'Nothing tracked yet' : `${tracked.length} tracked`}
              {goals.length > tracked.length && ` · ${goals.length - tracked.length} paused`}
              {complete > 0 && ` · ${complete} complete`}
              {tracked.length > 0 && ` · ${average}% on average`}
            </Typography>
          </Box>
          {goals.length > 0 && <Button variant="contained" startIcon={<AddIcon />} onClick={onAddGoal} sx={{ flex: 'none' }}>Add a goal</Button>}
        </Stack>
        {goals.length === 0 && (
          <Box sx={{ mt: 3, py: 4, textAlign: 'center', border: 1, borderStyle: 'dashed', borderColor: 'divider', borderRadius: 1 }}>
            <Typography sx={{ fontWeight: 600 }}>What are you working toward?</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2, px: 2 }}>
              Add a legendary, a mount, a build's gear or any set of achievements. Your account's progress fills in by itself.
            </Typography>
            <Button variant="outlined" startIcon={<AddIcon />} onClick={onAddGoal}>Add your first goal</Button>
          </Box>
        )}
        {goals.length > 0 && tracked.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
            Every goal is paused. Switch some back on to see them in the sidebar, By map and Inventory.
          </Typography>
        )}
      </Paper>

      {groupGoals(goals).map(([category, list]) => {
        const on = list.filter(g => !g.paused).length;
        const all = on === list.length;
        return (
          <Paper key={category} component="section" aria-label={category} sx={{ mt: 2, overflow: 'hidden' }}>
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1, px: 2, py: 1, borderBottom: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
              <Typography component="h3" sx={{ flex: 1, fontSize: 13, fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase', color: 'text.secondary' }}>
                {category}
              </Typography>
              <Typography variant="caption" color="text.secondary">{on} of {plural(list.length, 'goal')} tracked</Typography>
              <Tooltip title={all ? `Pause every ${category.toLowerCase()} goal` : `Track every ${category.toLowerCase()} goal`}>
                <Switch checked={all} onChange={() => onTrack(list.map(g => g.id), !all)}
                  slotProps={{ input: { 'aria-label': `Track all ${category}` } }} />
              </Tooltip>
            </Stack>
            {list.map((g, i) => {
              const s = summaries.get(g.id)!;
              return (
                <Stack key={g.id} direction="row" sx={{
                  alignItems: 'center', gap: 2, px: 2, py: 1.25,
                  ...(i > 0 && { borderTop: 1, borderColor: 'divider' }),
                }}>
                  <Box sx={{ flex: 1, minWidth: 0, opacity: g.paused ? 0.55 : 1, transition: 'opacity .2s' }}>
                    <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1, justifyContent: 'space-between' }}>
                      <Box sx={{ minWidth: 0 }}>
                        {g.paused ? (
                          <Typography noWrap sx={{ fontWeight: 600 }}>{g.name}{goalOwned(ctx, g) && <OwnedChip />}</Typography>
                        ) : (
                          <Link component="button" underline="hover" color="inherit" onClick={() => onOpen(g.id)}
                            sx={{ fontWeight: 600, fontSize: 'inherit', textAlign: 'left', display: 'block', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {g.name}{goalOwned(ctx, g) && <OwnedChip />}
                          </Link>
                        )}
                        {g.subtitle && <Typography variant="caption" color="text.secondary" noWrap component="div">{g.subtitle}</Typography>}
                      </Box>
                      <Typography variant="body2" sx={{ flex: 'none', fontVariantNumeric: 'tabular-nums', color: s.pct >= 100 ? 'success.main' : 'text.secondary' }}>
                        {g.paused ? 'Paused · ' : ''}{s.pct}%
                      </Typography>
                    </Stack>
                    <Box sx={{ mt: 0.75 }}><Progress value={s.pct} max={100} height={6} /></Box>
                  </Box>
                  <Switch checked={!g.paused} onChange={(_, checked) => onTrack([g.id], checked)}
                    slotProps={{ input: { 'aria-label': `Track ${g.name}` } }} />
                </Stack>
              );
            })}
          </Paper>
        );
      })}
    </Box>
  );
}
