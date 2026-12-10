import { Fragment, useMemo } from 'react';
import { Box, Button, Chip, FormControlLabel, IconButton, Link, Paper, Stack, Switch, Tooltip, Typography } from '@mui/material';
import FlagIcon from '@mui/icons-material/Flag';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import CheckIcon from '@mui/icons-material/Check';
import LockIcon from '@mui/icons-material/LockOutlined';
import ClockIcon from '@mui/icons-material/ScheduleOutlined';
import type { BitNames, Goal, ProgressContext } from '@/domain/model';
import { goalPlan, type PlanExtras, type PlanItem } from '@/domain/plan';
import { useStoredState } from '../../hooks/useStoredState';
import { doneRowSx } from '../../shared/celebrate';
import { goalRecipeItem, useShoppingPlan } from './RecipePlanner';

interface Props {
  goal: Goal;
  ctx: ProgressContext;
  /** Names for achievement bits, so a build's relic reads by name. */
  bitNames?: BitNames;
  /** Opens the tab a step lives on, at the step. */
  onShow: (item: PlanItem) => void;
  /** Picks the step to work on next, or undefined to follow the suggestion. Without it, Next can't be changed. */
  onFocus?: (key: string | undefined) => void;
}

/** The goal as one numbered list, in the order to do it, with the next step picked out. */
export default function GoalPlanView({ goal, ctx, bitNames, onShow, onFocus }: Props) {
  const [hideDone, setHideDone] = useStoredState('planHideDone', false);
  // The shopping list adds the daily crafts and a "gather" step, for goals that make an item
  const recipeGoals = useMemo(() => (goalRecipeItem(goal) ? [goal] : []), [goal]);
  const shop = useShoppingPlan(recipeGoals, ctx);
  const hasRecipe = !!(shop.book && shop.roots.length);

  const extras: PlanExtras = { bitNames };
  if (hasRecipe && shop.list) {
    const name = (id: number) => shop.book!.items[id] || shop.items?.[id]?.name || `Item ${id}`;
    extras.daily = shop.daily.map(d => ({ name: name(d.id), left: d.left, madeToday: d.madeToday }));
    const { buy, earn, currencies } = shop.list;
    const parts = [buy.length && `${buy.length} to buy`, earn.length && `${earn.length} to get in game`, currencies.length && `${currencies.length} currencies`].filter(Boolean);
    extras.materials = { left: buy.length + earn.length + currencies.length, summary: parts.length ? `${parts.join(', ')}; see the shopping list` : 'You have everything' };
  }
  const plan = goalPlan(ctx, goal, extras);
  if (!plan) return null;

  // Numbers run on through the phases; ongoing reminders and gear slots (done in any order) aren't numbered
  let n = 0;
  return (
    <Box sx={{ mt: 2 }}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
        <Typography sx={{ flex: 1 }} color="text.secondary">
          {plan.next
            ? <>{plan.done} of {plan.total} steps done. {plan.picked ? 'Working on' : 'Next'}: <Box component="b" sx={{ color: 'text.primary' }}>{plan.next.title}</Box></>
            : `All ${plan.total} steps done.`}
          {plan.next && onFocus && (
            <Box component="span" sx={{ display: 'block', fontSize: 13 }}>
              {plan.picked ? (
                <>You picked this. <Link component="button" type="button" variant="inherit" sx={{ verticalAlign: 'baseline' }}
                  onClick={() => onFocus(undefined)}>Go back to the suggestion</Link></>
              ) : 'Working on something else? Press the flag on any step to make it your next one.'}
            </Box>
          )}
        </Typography>
        {plan.done > 0 && (
          <FormControlLabel control={<Switch size="small" checked={hideDone} onChange={e => setHideDone(e.target.checked)} />}
            label={<Typography variant="body2">Hide finished steps</Typography>} />
        )}
      </Stack>

      {plan.phases.map(phase => {
        const items = phase.items.map(item => ({ item, number: item.ongoing || item.slot ? 0 : ++n }));
        // Finished steps sink to the bottom of their phase, so what's left reads first
        const sorted = [...items].sort((a, b) => Number(a.item.done) - Number(b.item.done));
        const shown = hideDone ? sorted.filter(({ item }) => !item.done) : sorted;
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
                <PlanRow item={item} number={number} next={item === plan.next} picked={plan.picked} last={i === shown.length - 1} onShow={onShow}
                  onFocus={onFocus} />
              </Fragment>
            ))}
          </Paper>
        );
      })}
    </Box>
  );
}

function PlanRow({ item, number, next, picked, last, onShow, onFocus }: {
  item: PlanItem; number: number; next: boolean; picked: boolean; last: boolean;
  onShow: (item: PlanItem) => void; onFocus?: (key: string | undefined) => void;
}) {
  const locked = !!item.lockedBy?.length;
  // The badge's colours: done, next or waiting; slots get a pill, other steps a numbered circle
  const tone = item.done ? { bgcolor: 'success.main', color: 'success.contrastText' }
    : next ? { bgcolor: 'primary.main', color: 'primary.contrastText' }
      : item.ongoing && !item.slot ? { color: 'warning.main', border: 1, borderColor: 'warning.main' }
        : { border: 1, borderColor: 'divider', color: 'text.secondary' };
  return (
    <Stack direction="row" sx={[
      { gap: 1.5, px: 2, py: 1.25, alignItems: 'flex-start', ...(!last && { borderBottom: 1, borderColor: 'divider' }) },
      doneRowSx(item.done),
      next && (theme => ({ backgroundColor: theme.alpha(theme.palette.primary.main, 0.12), boxShadow: `inset 3px 0 ${theme.palette.primary.main}` })),
    ]}>
      {/* The step's number, or a mark for done, locked and ongoing ones; gear shows its slot instead */}
      {item.slot ? (
        <Box sx={{
          width: 92, height: 24, borderRadius: 12, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5,
          fontSize: 12, fontWeight: 700, mt: 0.25, whiteSpace: 'nowrap', ...tone,
        }}>
          {item.done && <CheckIcon sx={{ fontSize: 15 }} />}{item.slot}
        </Box>
      ) : <Box sx={{
        width: 26, height: 26, borderRadius: '50%', flex: 'none', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 700, mt: 0.25, ...tone,
      }}>
        {item.done ? <CheckIcon sx={{ fontSize: 18 }} /> : item.ongoing ? <ClockIcon sx={{ fontSize: 17 }} /> : locked ? <LockIcon sx={{ fontSize: 15 }} /> : number}
      </Box>}
      <Box sx={{ flex: 1, minWidth: 0, opacity: item.done ? 0.75 : 1 }}>
        <Stack direction="row" sx={{ alignItems: 'baseline', gap: 1, flexWrap: 'wrap' }}>
          <Typography sx={{ fontWeight: next ? 700 : 500, textDecoration: item.done ? 'line-through' : 'none' }}>{item.title}</Typography>
          {next && <Chip size="small" color="primary" label={picked ? 'Working on' : 'Next'} sx={{ height: 20, fontWeight: 700 }} />}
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
      {onFocus && !item.done && !item.ongoing && (
        <Tooltip title={next && picked ? 'Stop working on this; go back to the suggested next step' : next ? 'This is the suggested next step' : 'Work on this next'}>
          <span>
            <IconButton size="small" aria-label={next && picked ? `Stop working on ${item.title}` : `Work on ${item.title} next`}
              disabled={next && !picked} onClick={() => onFocus(next && picked ? undefined : item.key)}
              sx={{ flex: 'none', mt: -0.25, color: next ? 'primary.main' : 'text.disabled', '&:hover': { color: 'primary.main' } }}>
              {next ? <FlagIcon fontSize="small" /> : <FlagOutlinedIcon fontSize="small" />}
            </IconButton>
          </span>
        </Tooltip>
      )}
    </Stack>
  );
}
