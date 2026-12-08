import { Box, List, ListItem, Paper, Typography } from '@mui/material';
import { goalOwned, stepState } from '@/domain/progress';
import { strikeSx, TickBox } from '../../shared/celebrate';
import { SourceChip } from '../../shared/common';
import type { GoalViewProps } from '../../types';

/** A goal's own steps, each ticked by hand or by holding the item that proves it. */
export default function CraftingSteps({ goal, ctx, setManualValue }: GoalViewProps) {
  const steps = goal.steps || [];
  return (
    <Paper sx={{ mt: 2 }}>
      <List disablePadding>
        {steps.map((step, i) => {
          const [id, name, detail] = step;
          const src = stepState(ctx, goal, step);
          const owned = goalOwned(ctx, goal);
          return (
            <ListItem key={id} divider={i < steps.length - 1} sx={{ alignItems: 'flex-start', gap: 1 }}>
              <TickBox
                edge="start" size="small" color="success" sx={{ mt: -0.5 }}
                checked={!!src} disabled={src === 'api'}
                title={owned ? 'Your account already has it' : src === 'api' ? 'Found in your inventory' : undefined}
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
