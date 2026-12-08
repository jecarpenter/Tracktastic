import type { ReactNode } from 'react';
import { Alert, Box, Button, Card, CardContent, Chip, Link, Paper, Stack, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import PersonIcon from '@mui/icons-material/PersonOutlined';
import ChecklistIcon from '@mui/icons-material/ChecklistRtl';
import MapIcon from '@mui/icons-material/MapOutlined';
import BackpackIcon from '@mui/icons-material/BackpackOutlined';
import Inventory2Icon from '@mui/icons-material/Inventory2Outlined';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import LockIcon from '@mui/icons-material/LockOutlined';
import type { BitNames, Goal, ProgressContext } from '@/domain/model';
import { REQUIRED_PERMISSIONS } from '@/content/permissions';
import type { SetManual } from '../../types';
import GoalsOverview from './GoalsOverview';

interface Props {
  /** Every goal, paused ones included. */
  goals: Goal[];
  ctx: ProgressContext;
  bitNames: BitNames;
  setManualValue: SetManual;
  connected: boolean;
  /** The connected account's name, if any. */
  accountName?: string;
  onAddGoal: () => void;
  /** Opens the tools for making a goal of one's own. */
  onBuild: () => void;
  onConnect: () => void;
  /** Opens a goal or another view. */
  onOpen: (view: string) => void;
  onTrack: (ids: string[], tracked: boolean) => void;
}

/**
 * Home: an overview of every goal once the player has goals or has connected an account;
 * otherwise what Tracktastic is for and how to start.
 */
export default function HomePage({ goals, ctx, bitNames, setManualValue, connected, accountName, onAddGoal, onBuild, onConnect, onOpen, onTrack }: Props) {
  if (goals.length || connected) {
    return (
      <Box>
        {!connected && (
          <Alert severity="info" sx={{ mb: 2, alignItems: 'center' }}
            action={<Button color="inherit" size="small" startIcon={<PersonIcon />} onClick={onConnect}>Connect</Button>}>
            Connect your account and your progress ticks itself off.
          </Alert>
        )}
        <GoalsOverview goals={goals} ctx={ctx} bitNames={bitNames} setManualValue={setManualValue} accountName={accountName}
          onAddGoal={onBuild} onBrowse={onAddGoal} onOpen={onOpen} onTrack={onTrack} />
      </Box>
    );
  }
  return <Welcome connected={connected} onAddGoal={onAddGoal} onConnect={onConnect} />;
}

/** The landing page for a new visitor: what Tracktastic is for and how to get going. */
function Welcome({ connected, onAddGoal, onConnect }: { connected: boolean; onAddGoal: () => void; onConnect: () => void }) {
  return (
    <Box>
      <Paper sx={{ p: { xs: 3, sm: 5 }, textAlign: { xs: 'left', sm: 'center' } }}>
        <Typography variant="h4" component="h2" sx={{ fontWeight: 700, fontSize: { xs: 26, sm: 34 } }}>
          Know exactly what's left for your next goal
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 1.5, maxWidth: 620, mx: { sm: 'auto' } }}>
          Tracktastic turns Guild Wars 2 legendaries, mounts, collections and achievements into a checklist that
          fills itself in from your account, then shows you where to go and what to keep.
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5, mt: 3, justifyContent: 'center' }}>
          <Button variant="contained" size="large" startIcon={<AddIcon />} onClick={onAddGoal}>Add your first goal</Button>
          {!connected && (
            <Button variant="outlined" size="large" startIcon={<PersonIcon />} onClick={onConnect}>Connect your account</Button>
          )}
        </Stack>
      </Paper>

      <SectionTitle>Getting started</SectionTitle>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' }, gap: 2 }}>
        <Step n={1} title="Pick a goal"
          action={<Button size="small" startIcon={<AddIcon />} onClick={onAddGoal}>Add a goal</Button>}>
          Choose a featured legendary or mount, track a build's gear, or build your own goal from any achievements.
        </Step>
        <Step n={2} done={connected} title="Connect your account" optional
          action={!connected && <Button size="small" startIcon={<PersonIcon />} onClick={onConnect}>Add API key</Button>}>
          Create a key at{' '}
          <Link href="https://account.arena.net/applications" target="_blank" rel="noopener">account.arena.net/applications</Link>{' '}
          with <b>{REQUIRED_PERMISSIONS.join(', ')}</b>. Your progress then ticks itself off. Without a key you can tick
          things by hand.
        </Step>
        <Step n={3} title="Work through it">
          Follow the checklist, plan a play session map by map, and check your bags before you sell or salvage anything.
        </Step>
      </Box>

      <SectionTitle>What it's good for</SectionTitle>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 2 }}>
        <Feature icon={<ChecklistIcon />} title="Goal checklists">
          Every achievement, collection item and crafting step a goal needs, with progress bars and what to do next.
        </Feature>
        <Feature icon={<MapIcon />} title="By map">
          Everything left across all your goals, grouped by the map you do it on, so one trip clears several goals.
        </Feature>
        <Feature icon={<BackpackIcon />} title="Inventory advice">
          Your bags and bank laid out like the game, showing which items a goal still needs and which you can let go.
        </Feature>
        <Feature icon={<Inventory2Icon />} title="Shopping list">
          Every legendary broken down to what to buy, craft and earn, with Trading Post prices, in one shopping list across your goals.
        </Feature>
      </Box>

      <Stack direction="row" sx={{ gap: 1.5, alignItems: 'flex-start', mt: 3, color: 'text.secondary' }}>
        <LockIcon fontSize="small" sx={{ mt: 0.25 }} />
        <Typography variant="body2">
          No sign-up: your goals and ticks are saved in this browser, and once you connect, to your GW2 account so they
          follow you to other browsers (you can switch that off). Your API key is only ever sent to api.guildwars2.com.
        </Typography>
      </Stack>
    </Box>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <Typography variant="h6" component="h3" sx={{ fontWeight: 700, mt: 4, mb: 1.5 }}>{children}</Typography>;
}

function Step({ n, title, done, optional, action, children }: {
  n: number; title: string; done?: boolean; optional?: boolean; action?: ReactNode; children: ReactNode;
}) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1 }}>
          {done ? <CheckCircleIcon color="success" aria-label="Done" /> : (
            <Box sx={{
              width: 24, height: 24, borderRadius: '50%', border: 2, borderColor: 'primary.main', color: 'primary.main',
              display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 700, flex: 'none',
            }}>{n}</Box>
          )}
          <Typography sx={{ fontWeight: 700 }}>{title}</Typography>
          {optional && <Chip label="Optional" size="small" variant="outlined" />}
        </Stack>
        <Typography variant="body2" color="text.secondary">{children}</Typography>
        {action && <Box sx={{ mt: 1.5 }}>{action}</Box>}
      </CardContent>
    </Card>
  );
}

function Feature({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1.25, mb: 0.75, color: 'primary.main' }}>
          {icon}
          <Typography sx={{ fontWeight: 700, color: 'text.primary' }}>{title}</Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary">{children}</Typography>
      </CardContent>
    </Card>
  );
}
