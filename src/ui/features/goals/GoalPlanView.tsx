import { Fragment, useMemo } from 'react';
import { Box, Button, Chip, FormControlLabel, Paper, Stack, Switch, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import LockIcon from '@mui/icons-material/LockOutlined';
import ClockIcon from '@mui/icons-material/ScheduleOutlined';
import type { Goal, ProgressContext } from '@/domain/model';
import { goalPlan, type PlanExtras, type PlanItem } from '@/domain/plan';
import { useStoredState } from '../../hooks/useStoredState';
import { goalRecipeItem, useShoppingPlan } from './RecipePlanner';

interface Props {
  goal: Goal;
  ctx: ProgressContext;
  /** Opens the tab a step lives on, at the step. */
  onShow: (item: PlanItem) => void;
}

/** The goal as one numbered list, in the order to do it, with the next step picked out. */
export default function GoalPlanView({ goal, ctx, onShow }: Props) {
  const [hideDone, setHideDone] = useStoredState('planHideDone', false);
  // The shopping list adds the daily crafts and a "gather" step, for goals that make an item
  const recipeGoals = useMemo(() => (goalRecipeItem(goal) ? [goal] : []), [goal]);
  const shop = useShoppingPlan(recipeGoals, ctx);
  const hasRecipe = !!(shop.book && shop.roots.length);

  const extras: PlanExtras = {};
  if (hasRecipe && shop.list) {
    const name = (id: number) => shop.book!.items[id] || shop.items?.[id]?.name || `Item ${id}`;
    extras.daily = shop.daily.map(d => ({ name: name(d.id), left: d.left, madeToday: d.madeToday }));
    const { buy, earn, currencies } = shop.list;
    const parts = [buy.length && `${buy.length} to buy`, earn.length && `${earn.length} to get in game`, currencies.length && `${currencies.length} currencies`].filter(Boolean);
    extras.materials = { left: buy.length + earn.length + currencies.length, summary: parts.length ? `${parts.join(', ')}; see the shopping list` : 'You have everything' };
  }
  const plan = goalPlan(ctx, goal, extras);
  if (!plan) return null;

  // Numbers run on through the phases; ongoing reminders aren't numbered
  let n = 0;
  return (
    <Box sx={{ mt: 2 }}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
        <Typography sx={{ flex: 1 }} color="text.secondary">
          {plan.next
            ? <>{plan.done} of {plan.total} steps done. Next: <Box component="b" sx={{ color: 'text.primary' }}>{plan.next.title}</Box></>
            : `All ${plan.total} steps done.`}
        </Typography>
        {plan.done > 0 && (
          <FormControlLabel control={<Switch size="small" checked={hideDone} onChange={e => setHideDone(e.target.checked)} />}
            label={<Typography variant="body2">Hide finished steps</Typography>} />
        )}
      </Stack>

      {plan.phases.map(phase => {
        const items = phase.items.map(item => ({ item, number: item.ongoing ? 0 : ++n }));
        const shown = hideDone ? items.filter(({ item }) => !item.done) : items;
        const finished = phase.items.length > 0 && phase.items.every(i => i.done || i.ongoing) && phase.items.some(i => i.done);
        return (
          <Paper key={phase.id} sx={{ mb: 1.5, overflow: 'hidden' }}>
            <Box sx={{ px: 2, py: 1, bgcolor: 'action.hover', borderBottom: shown.length ? 1 : 0, borderColor: 'divider' }}>
              <Typography sx={{ fontSize: 13, fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase', color: finished ? 'success.main' : 'text.secondary' }}>
                {phase.title}{finished && ' ✓'}
              </Typography>
              <Typography variant="caption" color="text.secondary">{phase.hint}</Typography>
            </Box>
            {shown.map(({ item, number }, i) => (
              <Fragment key={item.key}>
                <PlanRow item={item} number={number} next={item === plan.next} last={i === shown.length - 1} onShow={onShow} />
              </Fragment>
            ))}
          </Paper>
        );
      })}
    </Box>
  );
}

function PlanRow({ item, number, next, last, onShow }: { item: PlanItem; number: number; next: boolean; last: boolean; onShow: (item: PlanItem) => void }) {
  const locked = !!item.lockedBy?.length;
  return (
    <Stack direction="row" sx={theme => ({
      gap: 1.5, px: 2, py: 1.25, alignItems: 'flex-start',
      ...(!last && { borderBottom: 1, borderColor: 'divider' }),
      ...(next && {
        backgroundColor: theme.alpha(theme.palette.primary.main, 0.12),
        boxShadow: `inset 3px 0 ${theme.palette.primary.main}`,
      }),
    })}>
      {/* The step's number, or a mark for done, locked and ongoing ones */}
      <Box sx={{
        width: 26, height: 26, borderRadius: '50%', flex: 'none', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 700, mt: 0.25,
        ...(item.done ? { bgcolor: 'success.main', color: 'success.contrastText' }
          : next ? { bgcolor: 'primary.main', color: 'primary.contrastText' }
            : item.ongoing ? { color: 'warning.main', border: 1, borderColor: 'warning.main' }
              : { border: 1, borderColor: 'divider', color: 'text.secondary' }),
      }}>
        {item.done ? <CheckIcon sx={{ fontSize: 18 }} /> : item.ongoing ? <ClockIcon sx={{ fontSize: 17 }} /> : locked ? <LockIcon sx={{ fontSize: 15 }} /> : number}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0, opacity: item.done ? 0.6 : 1 }}>
        <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1, flexWrap: 'wrap' }}>
          <Typography sx={{ fontWeight: next ? 700 : 500, textDecoration: item.done ? 'line-through' : 'none' }}>{item.title}</Typography>
          {next && <Chip size="small" color="primary" label="Next" sx={{ height: 20, fontWeight: 700 }} />}
        </Stack>
        {item.detail && <Typography variant="body2" color="text.secondary">{item.detail}</Typography>}
        {locked && (
          <Typography variant="body2" color="warning.main">Needs {item.lockedBy!.join(' and ')} first</Typography>
        )}
      </Box>
      {item.progress && item.progress.max > 1 && (
        <Typography variant="body2" sx={{ flex: 'none', fontVariantNumeric: 'tabular-nums', color: item.done ? 'success.main' : 'text.secondary', mt: 0.25 }}>
          {item.progress.cur} / {item.progress.max}
        </Typography>
      )}
      {item.view && !item.done && (
        <Button size="small" onClick={() => onShow(item)} sx={{ flex: 'none', minWidth: 0 }}>Show</Button>
      )}
    </Stack>
  );
}
