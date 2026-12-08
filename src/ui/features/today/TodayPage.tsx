import { useEffect, useState, type ReactNode } from 'react';
import {
  Alert, Box, Button, ButtonBase, Chip, Collapse, IconButton, LinearProgress, List, ListItem, Paper, Skeleton, Stack, Tooltip, Typography,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import RefreshIcon from '@mui/icons-material/Refresh';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type { AccountSnapshot } from '@/domain/model';
import {
  countDone, countdown, nextDailyReset, nextWeeklyReset, objectiveDone,
  type ChecklistEntry, type ChecklistGroup, type VaultSet,
} from '@/domain/resets';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { useStoredState } from '../../hooks/useStoredState';
import { strikeSx } from '../../shared/celebrate';
import { Progress, SectionTitle } from '../../shared/common';

interface Props {
  account: AccountSnapshot | null;
  apiKey: string;
  onConnect: () => void;
}

/** The current time, ticking once a minute, for the reset countdowns. */
function useMinute() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/** Daily and weekly content: the Wizard's Vault, world bosses, Hero's Choice chests, crafting, dungeons and raids. */
export default function TodayPage({ account, apiKey, onConnect }: Props) {
  const services = useServices();
  const key = apiKey.trim();
  const now = useMinute();
  const [reloads, setReloads] = useState(0);
  // Reload after each account sync and on request; the page also reloads when a reset passes
  const daily = nextDailyReset(now).getTime();
  const { data, error } = useLoad(
    account && key ? () => services.loadToday(key) : null,
    [account?.syncedAt?.getTime(), key, reloads, daily],
  );

  const resets = (
    <Typography color="text.secondary">
      Daily reset in <b>{countdown(daily - now.getTime())}</b> · weekly reset in <b>{countdown(nextWeeklyReset(now).getTime() - now.getTime())}</b>
    </Typography>
  );

  if (!account || !key) {
    return (
      <Box>
        <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>Today</Typography>
        {resets}
        <Alert severity="info" sx={{ mt: 2 }} action={<Button color="inherit" onClick={onConnect}>Connect</Button>}>
          Connect your account to see your Wizard's Vault objectives, world bosses and the rest of today's checklist.
        </Alert>
      </Box>
    );
  }

  const noAccess = data && Object.values(data).every(v => v == null);
  return (
    <Box>
      <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1 }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>Today</Typography>
          {resets}
        </Box>
        <Tooltip title="Check again">
          <IconButton aria-label="Check again" onClick={() => setReloads(n => n + 1)}><RefreshIcon /></IconButton>
        </Tooltip>
      </Stack>

      {error && <Alert severity="error" sx={{ mt: 2 }}>Couldn't load today's progress: {error}</Alert>}
      {noAccess && (
        <Alert severity="warning" sx={{ mt: 2 }}>
          Your API key can't see daily progress. Make a key with the <b>progression</b> permission and connect it again.
        </Alert>
      )}
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        The API can be a few minutes behind the game.
      </Typography>

      {!data ? (
        [0, 1, 2].map(i => <Skeleton key={i} variant="rounded" height={120} sx={{ mt: 2 }} />)
      ) : (
        <>
          <Vault title="Wizard's Vault · daily" set={data.vaultDaily} />
          <Vault title="Wizard's Vault · weekly" set={data.vaultWeekly} />
          {!!data.vaultSpecial?.objectives.length && <Vault title="Wizard's Vault · special" set={data.vaultSpecial} />}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 2 }}>
            <Checklist title="World bosses" note="Daily" entries={data.worldBosses} />
            <Checklist title="Hero's Choice chests" note="Daily, one per map meta" entries={data.heroChests} />
          </Box>
          <Checklist title="Daily crafting" note="Daily, time-gated materials" entries={data.dailyCrafting} />
          <Groups title="Raids" note="Weekly" groups={data.raids} />
          <Groups title="Dungeons" note="Daily" groups={data.dungeons} />
        </>
      )}
    </Box>
  );
}

interface SectionProps { title: string; note?: string; done: number; total: number; children: ReactNode }

/** A titled section whose heading folds it away; which ones are folded is remembered. */
function Section({ title, note, done, total, children }: SectionProps) {
  const [folded, setFolded] = useStoredState<Record<string, boolean>>('todayFolded', {});
  const open = !folded[title];
  return (
    <Box>
      <ButtonBase onClick={() => setFolded(f => ({ ...f, [title]: open }))} aria-expanded={open}
        sx={{ display: 'flex', width: '100%', alignItems: 'baseline', gap: 1, mt: 3, mb: 1, borderRadius: 1, textAlign: 'left' }}>
        <ExpandMoreIcon fontSize="small" sx={{ alignSelf: 'center', color: 'text.secondary', transition: 'transform .2s', transform: open ? 'none' : 'rotate(-90deg)' }} />
        <Box sx={{ '& h3': { m: 0 } }}><SectionTitle>{title}</SectionTitle></Box>
        {note && <Typography variant="caption" color="text.secondary">{note}</Typography>}
        <Box sx={{ flex: 1 }} />
        <Typography variant="body2" color={done === total ? 'success.main' : 'text.secondary'} sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
          {done}/{total}
        </Typography>
      </ButtonBase>
      <Collapse in={open}>{children}</Collapse>
    </Box>
  );
}

const TRACK_COLOR: Record<string, 'success' | 'error' | 'warning'> = { PvE: 'success', PvP: 'error', WvW: 'warning' };

function Vault({ title, set }: { title: string; set: VaultSet | null }) {
  if (!set) return null;
  const done = set.objectives.filter(objectiveDone).length;
  return (
    <Section title={title} done={done} total={set.objectives.length}>
      <Paper>
        {set.meta && (
          <Box sx={{ px: 2, pt: 1.5, pb: 1, borderBottom: 1, borderColor: 'divider' }}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>Reward chest</Typography>
              <Typography variant="body2" color="text.secondary">
                {set.meta.claimed ? 'Claimed' : `${Math.min(set.meta.current, set.meta.complete)} of ${set.meta.complete} objectives`}
              </Typography>
            </Stack>
            <Progress value={set.meta.current} max={set.meta.complete} />
          </Box>
        )}
        <List disablePadding>
          {set.objectives.map((o, i) => {
            const finished = objectiveDone(o);
            return (
              <ListItem key={o.id} divider={i < set.objectives.length - 1} sx={{ gap: 1.5, py: 1 }}>
                <Box sx={{ width: 22, flex: 'none', color: 'success.main', display: 'flex' }}>{finished && <CheckIcon fontSize="small" />}</Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography><Box component="span" sx={strikeSx(finished)}>{o.title}</Box></Typography>
                  {!finished && o.complete > 1 && (
                    <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mt: 0.5 }}>
                      <LinearProgress variant="determinate" value={(100 * o.current) / o.complete} sx={{ flex: 1, height: 5, borderRadius: 99 }} />
                      <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>{o.current}/{o.complete}</Typography>
                    </Stack>
                  )}
                </Box>
                <Chip label={o.track} size="small" variant="outlined" color={TRACK_COLOR[o.track] || 'default'} sx={{ height: 20, fontSize: 11 }} />
                <Typography variant="body2" color="text.secondary" sx={{ width: 64, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
                  title={o.claimed ? 'Reward claimed' : 'Astral Acclaim'}>
                  {o.claimed ? 'claimed' : `${o.acclaim} AA`}
                </Typography>
              </ListItem>
            );
          })}
        </List>
      </Paper>
    </Section>
  );
}

function Entries({ entries }: { entries: ChecklistEntry[] }) {
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75 }}>
      {entries.map(e => (
        <Chip key={e.id} label={e.name} size="small" color={e.done ? 'success' : 'default'} variant={e.done ? 'filled' : 'outlined'}
          icon={e.done ? <CheckIcon /> : undefined} />
      ))}
    </Stack>
  );
}

function Checklist({ title, note, entries }: { title: string; note?: string; entries: ChecklistEntry[] | null }) {
  if (!entries?.length) return null;
  return (
    <Section title={title} note={note} done={countDone(entries)} total={entries.length}>
      <Paper sx={{ p: 1.5 }}><Entries entries={entries} /></Paper>
    </Section>
  );
}

function Groups({ title, note, groups }: { title: string; note?: string; groups: ChecklistGroup[] | null }) {
  if (!groups?.length) return null;
  const entries = groups.flatMap(g => g.entries);
  return (
    <Section title={title} note={note} done={countDone(entries)} total={entries.length}>
      <Paper>
        <List disablePadding>
          {groups.map((g, i) => (
            <ListItem key={g.id} divider={i < groups.length - 1} sx={{ gap: 1.5, py: 1, alignItems: 'flex-start', flexDirection: { xs: 'column', sm: 'row' } }}>
              <Typography sx={{ width: { sm: 200 }, flex: 'none', fontWeight: 600, pt: 0.25 }}>{g.name}</Typography>
              <Entries entries={g.entries} />
            </ListItem>
          ))}
        </List>
      </Paper>
    </Section>
  );
}
