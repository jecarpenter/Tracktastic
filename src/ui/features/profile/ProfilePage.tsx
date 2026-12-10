import { useMemo } from 'react';
import { Alert, Avatar, Box, Button, ButtonBase, Chip, Paper, Skeleton, Stack, Typography } from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import type { AccountSnapshot, CharacterSummary, Goal, ProgressContext, TrackedEntry } from '@/domain/model';
import { goalsFor, playedLabel, sortCharacters, type CharacterPrefs } from '@/domain/characters';
import type { Profession, Specialization } from '@/application/gameInfo';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { useStoredState } from '../../hooks/useStoredState';
import CharacterDetail from './CharacterDetail';

interface Props {
  account: AccountSnapshot | null;
  ctx: ProgressContext;
  /** Tracked goals, and the ones already completed. */
  goals: Goal[];
  completed: Goal[];
  prefs: CharacterPrefs;
  setPrefs: (update: (p: CharacterPrefs) => CharacterPrefs) => void;
  onOpen: (goalId: string) => void;
  onConnect: () => void;
  /** Adds a gear goal for a character, tracks the legendaries it needs, and gives them all to it. */
  onCreateGear: (character: string, entries: TrackedEntry[], legendaryGoals: string[]) => void;
}

/** The account at a glance: its characters, the main first, and what each is working toward. */
export default function ProfilePage({ account, ctx, goals, completed, prefs, setPrefs, onOpen, onConnect, onCreateGear }: Props) {
  const { gameInfo } = useServices();
  const chars = useMemo(() => sortCharacters(account?.characters || [], prefs.main), [account?.characters, prefs.main]);
  const { data: professions } = useLoad(chars.length ? () => gameInfo.professions() : null, [chars.length > 0]);
  // What each character runs, and every specialization of its profession, for the builds it plans
  const specIds = [...new Set(chars.flatMap(c => [...(c.build?.specs || []), ...(professions?.[c.profession]?.specializations || [])]))];
  const { data: specs } = useLoad(specIds.length ? () => gameInfo.specializations(specIds) : null, [specIds.join()]);
  const [picked, setPicked] = useStoredState<string | null>('profileCharacter', null);
  const selected = chars.find(c => c.name === picked) || chars[0];

  if (!account) {
    return (
      <Paper sx={{ p: 3 }}>
        <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>Your profile</Typography>
        <Typography color="text.secondary" sx={{ mt: 1, mb: 2 }}>
          Connect your account to see your characters, what they're wearing and which goals each one is working toward.
        </Typography>
        <Button variant="contained" onClick={onConnect}>Connect account</Button>
      </Paper>
    );
  }

  const unassigned = goals.filter(g => !prefs.goals?.[g.id] || !chars.some(c => c.name === prefs.goals?.[g.id]));
  const created = account.created && new Date(account.created).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <Box>
      <Paper sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>{account.name}</Typography>
        <Typography color="text.secondary" variant="body2">
          {[created && `Playing since ${created}`, account.age && `${playedLabel(account.age)} played`].filter(Boolean).join(' · ')}
        </Typography>
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', mt: 1.5 }}>
          {account.characters && <Stat value={account.characters.length} label={account.characters.length === 1 ? 'character' : 'characters'} />}
          {account.armory && <Stat value={account.armory.size} label="in the Legendary Armory" />}
          {account.mounts && <Stat value={account.mounts.size} label={account.mounts.size === 1 ? 'mount' : 'mounts'} />}
          <Stat value={goals.length} label={goals.length === 1 ? 'goal tracked' : 'goals tracked'} />
          {completed.length > 0 && <Stat value={completed.length} label="completed" />}
        </Stack>
      </Paper>

      {!account.characters ? (
        <Alert severity="info" sx={{ mt: 2 }}>Your API key needs the "characters" permission to show your characters.</Alert>
      ) : (<>
        <Typography variant="overline" component="h3" color="text.secondary" sx={{ display: 'block', mt: 2.5, mb: 1, fontWeight: 700 }}>
          Characters
        </Typography>
        {!prefs.main && chars.length > 1 && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: -0.5, mb: 1.5 }}>
            Pick a main on its details below. Give goals to a character to keep each one's plans apart; goals you don't
            give to anyone stay with the whole account.
          </Typography>
        )}
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', xl: 'repeat(3, 1fr)' }, gap: 1.5 }}>
          {chars.map(c => (
            <CharacterCard key={c.name} char={c} main={c.name === prefs.main} active={c === selected}
              professions={professions} specs={specs} goalCount={goalsFor(goals, prefs, c.name).length} onClick={() => setPicked(c.name)} />
          ))}
        </Box>

        {selected && (
          <Box sx={{ mt: 2.5 }}>
            <CharacterDetail key={selected.name} char={selected} ctx={ctx} goals={goals} prefs={prefs} setPrefs={setPrefs}
              professions={professions} specs={specs} onOpen={onOpen}
              onCreateGear={(entries, legendaries) => onCreateGear(selected.name, entries, legendaries)} />
          </Box>
        )}

        {unassigned.length > 0 && chars.length > 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            {unassigned.length} {unassigned.length === 1 ? 'goal is' : 'goals are'} for the whole account:{' '}
            {unassigned.map(g => g.name).join(', ')}.
          </Typography>
        )}
      </>)}
    </Box>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <Box sx={{ px: 1.5, py: 0.75, borderRadius: 1, bgcolor: 'action.hover' }}>
      <Typography component="span" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{value.toLocaleString()}</Typography>
      <Typography component="span" variant="body2" color="text.secondary"> {label}</Typography>
    </Box>
  );
}

/** The elite spec when the build uses one, else the core profession: its name and icon. */
export function characterClass(c: CharacterSummary, professions?: Record<string, Profession> | null, specs?: Record<number, Specialization> | null) {
  const elite = (c.build?.specs || []).map(id => specs?.[id]).find(s => s?.elite);
  return {
    name: elite?.name || c.profession,
    icon: elite?.profession_icon_big || elite?.profession_icon || professions?.[c.profession]?.icon_big || professions?.[c.profession]?.icon,
  };
}

function CharacterCard({ char: c, main, active, professions, specs, goalCount, onClick }: {
  char: CharacterSummary; main: boolean; active: boolean; professions?: Record<string, Profession> | null;
  specs?: Record<number, Specialization> | null; goalCount: number; onClick: () => void;
}) {
  const cls = characterClass(c, professions, specs);
  const crafts = c.crafting.filter(d => d.active !== false && d.rating > 0);
  return (
    <ButtonBase onClick={onClick} aria-pressed={active} sx={{ display: 'block', textAlign: 'left', borderRadius: 1 }}>
      <Paper sx={theme => ({
        p: 2, height: '100%', display: 'flex', gap: 1.5, alignItems: 'flex-start', transition: 'box-shadow .15s, background-color .15s',
        '&:hover': { backgroundColor: theme.alpha(theme.palette.primary.main, 0.06) },
        ...(active && { boxShadow: `inset 0 0 0 2px ${theme.palette.primary.main}` }),
      })}>
        {cls.icon
          ? <Avatar src={cls.icon} alt="" variant="rounded" sx={{ width: 44, height: 44, bgcolor: 'transparent', flex: 'none' }} />
          : <Skeleton variant="rounded" width={44} height={44} sx={{ flex: 'none' }} />}
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75 }}>
            <Typography noWrap sx={{ fontWeight: 700 }}>{c.name}</Typography>
            {main && <Chip size="small" color="primary" icon={<StarIcon />} label="Main" sx={{ height: 20, fontWeight: 700, '& .MuiChip-icon': { fontSize: 14 } }} />}
          </Stack>
          <Typography variant="body2" color="text.secondary" noWrap>
            Level {c.level} {[c.race, cls.name].filter(Boolean).join(' ')}
          </Typography>
          <Typography variant="caption" color="text.secondary" component="div" noWrap>
            {[c.age != null && playedLabel(c.age), goalCount > 0 && `${goalCount} ${goalCount === 1 ? 'goal' : 'goals'}`].filter(Boolean).join(' · ')}
          </Typography>
          {crafts.length > 0 && (
            <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap', mt: 0.75 }}>
              {crafts.map(d => <Chip key={d.discipline} size="small" variant="outlined" label={`${d.discipline} ${d.rating}`} sx={{ height: 20, fontSize: 11 }} />)}
            </Stack>
          )}
        </Box>
      </Paper>
    </ButtonBase>
  );
}
