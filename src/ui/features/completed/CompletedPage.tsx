import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import TrophyIcon from '@mui/icons-material/EmojiEvents';
import type { Goal } from '@/domain/model';
import { goalCategory } from '@/domain/goals';
import { Shine } from '../../shared/celebrate';

interface Props {
  /** Completed goals, newest first. */
  goals: Goal[];
  /** The goal completed a moment ago, which gets a shine as it arrives. */
  fresh?: string | null;
  onOpen: (id: string) => void;
  onReopen: (goal: Goal) => void;
}

const longDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: 'long' });

/** Every goal the player has marked complete: a trophy case. */
export default function CompletedPage({ goals, fresh, onOpen, onReopen }: Props) {
  return (
    <Box>
      <Paper sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 2 }}>
          <Box sx={{
            width: 52, height: 52, borderRadius: '50%', display: 'grid', placeItems: 'center', flex: 'none', color: '#2b1c03',
            background: 'radial-gradient(circle at 35% 30%, #fff1c4, #e8b54a 55%, #a8741f)',
            boxShadow: '0 0 18px rgba(232, 181, 74, .35)',
          }}>
            <TrophyIcon sx={{ fontSize: 30 }} />
          </Box>
          <Box>
            <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>Completed goals</Typography>
            <Typography color="text.secondary" variant="body2">
              {goals.length
                ? `${goals.length} goal${goals.length === 1 ? '' : 's'} finished${goals[0] ? `, most recently ${goals[0].name}` : ''}.`
                : 'Nothing here yet. When a goal reaches 100%, press Complete goal on its page and it lands here.'}
            </Typography>
          </Box>
        </Stack>
      </Paper>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', xl: 'repeat(3, 1fr)' }, gap: 1.5, mt: 2 }}>
        {goals.map(g => (
          <Paper key={g.id} sx={theme => ({
            position: 'relative', p: 2, display: 'flex', flexDirection: 'column', gap: 1, overflow: 'hidden',
            borderTop: '3px solid #e8b54a',
            backgroundImage: `linear-gradient(180deg, rgba(232, 181, 74, .1), transparent 60%)`,
            ...theme.applyStyles('light', { backgroundImage: 'linear-gradient(180deg, rgba(232, 181, 74, .16), transparent 60%)' }),
          })}>
            {g.id === fresh && <Shine />}
            <Stack direction="row" sx={{ gap: 1.25, alignItems: 'flex-start' }}>
              <TrophyIcon sx={{ color: '#e8b54a', mt: 0.25 }} />
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography sx={{ fontWeight: 700, lineHeight: 1.3 }}>{g.name}</Typography>
                <Typography variant="caption" color="text.secondary" component="div">{g.subtitle || goalCategory(g)}</Typography>
              </Box>
            </Stack>
            <Typography variant="body2" color="success.main" sx={{ fontWeight: 600 }}>Completed {longDate(g.completedAt!)}</Typography>
            <Stack direction="row" sx={{ gap: 1, mt: 'auto' }}>
              <Button size="small" onClick={() => onOpen(g.id)}>View</Button>
              <Button size="small" color="inherit" onClick={() => onReopen(g)} sx={{ color: 'text.secondary' }}>Track again</Button>
            </Stack>
          </Paper>
        ))}
      </Box>
    </Box>
  );
}
