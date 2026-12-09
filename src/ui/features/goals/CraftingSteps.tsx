import { Box, IconButton, Link, List, ListItem, Paper, Tooltip, Typography } from '@mui/material';
import TrophyIcon from '@mui/icons-material/EmojiEventsOutlined';
import RecipeIcon from '@mui/icons-material/AccountTreeOutlined';
import type { Step } from '@/domain/model';
import type { StepTarget } from '@/domain/plan';
import { goalOwned, stepState } from '@/domain/progress';
import { strikeSx, TickBox } from '../../shared/celebrate';
import { SourceChip } from '../../shared/common';
import type { GoalViewProps } from '../../types';

interface Props extends GoalViewProps {
  /** Where each step comes from, when the page can show it. */
  targetOf?: (step: Step) => StepTarget | null;
  onGo?: (target: StepTarget) => void;
}

/** A goal's own steps, each ticked by hand or by holding the item that proves it. */
export default function CraftingSteps({ goal, ctx, setManualValue, targetOf, onGo }: Props) {
  const steps = goal.steps || [];
  return (
    <Paper sx={{ mt: 2 }}>
      <List disablePadding>
        {steps.map((step, i) => {
          const [id, name, detail] = step;
          const src = stepState(ctx, goal, step);
          const owned = goalOwned(ctx, goal);
          const target = onGo && targetOf?.(step);
          const hint = !target ? undefined : target.kind === 'achievement' ? 'Go to the achievement that rewards it' : 'Go to its recipe';
          return (
            <ListItem key={id} data-focus={`s:${id}`} divider={i < steps.length - 1} sx={{ alignItems: 'flex-start', gap: 1 }}>
              <TickBox
                edge="start" size="small" color="success" sx={{ mt: -0.5 }}
                checked={!!src} disabled={src === 'api'}
                title={owned ? 'Your account already has it' : src === 'api' ? 'Found in your inventory' : undefined}
                onChange={e => setManualValue(`s:${goal.id}:${id}`, e.target.checked)}
              />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography>
                  {target
                    ? <Link component="button" color="inherit" underline="hover" title={hint} onClick={() => onGo!(target)}
                        sx={{ font: 'inherit', textAlign: 'left' }}><Box component="span" sx={strikeSx(!!src)}>{name}</Box></Link>
                    : <Box component="span" sx={strikeSx(!!src)}>{name}</Box>}
                </Typography>
                <Typography variant="body2" color="text.secondary">{detail}</Typography>
              </Box>
              <SourceChip source={src} />
              {target && (
                <Tooltip title={hint}>
                  <IconButton size="small" onClick={() => onGo!(target)} aria-label={`${hint}: ${name}`} sx={{ mt: -0.5 }}>
                    {target.kind === 'achievement' ? <TrophyIcon fontSize="small" /> : <RecipeIcon fontSize="small" />}
                  </IconButton>
                </Tooltip>
              )}
            </ListItem>
          );
        })}
      </List>
    </Paper>
  );
}
