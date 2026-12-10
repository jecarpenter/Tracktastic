import { useState } from 'react';
import { Alert, Avatar, Box, Button, Chip, IconButton, Link, MenuItem, Paper, Skeleton, Stack, TextField, Tooltip, Typography } from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import StarOutlineIcon from '@mui/icons-material/StarBorder';
import CloseIcon from '@mui/icons-material/Close';
import BuildIcon from '@mui/icons-material/HandymanOutlined';
import type { CharacterSummary, GearPiece, Goal, Item, ProgressContext, TrackedEntry } from '@/domain/model';
import { assignGoal, GEAR_LAYOUT, goalsFor, goalSuits, playedLabel, slotLabel, type CharacterPrefs } from '@/domain/characters';
import { goalSummary } from '@/domain/progress';
import type { Profession, Specialization } from '@/application/gameInfo';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { Progress } from '../../shared/common';
import { RARITY } from '../inventory/verdicts';
import { characterClass } from './ProfilePage';
import GearPlanner from './GearPlanner';

interface Props {
  char: CharacterSummary;
  ctx: ProgressContext;
  goals: Goal[];
  prefs: CharacterPrefs;
  setPrefs: (update: (p: CharacterPrefs) => CharacterPrefs) => void;
  professions?: Record<string, Profession> | null;
  specs?: Record<number, Specialization> | null;
  onOpen: (goalId: string) => void;
  /** Adds a gear goal for the character, with the legendary goals it needs. */
  onCreateGear: (entries: TrackedEntry[], legendaryGoals: string[]) => void;
}

/** One character: its build, what it's wearing, and the goals it's working toward. */
export default function CharacterDetail({ char: c, ctx, goals, prefs, setPrefs, professions, specs, onOpen, onCreateGear }: Props) {
  const [planning, setPlanning] = useState(false);
  const main = prefs.main === c.name;
  const cls = characterClass(c, professions, specs);
  const created = c.created && new Date(c.created).toLocaleDateString(undefined, { dateStyle: 'medium' });

  return (
    <Paper sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack direction="row" sx={{ gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
        {cls.icon && <Avatar src={cls.icon} alt="" variant="rounded" sx={{ width: 56, height: 56, bgcolor: 'transparent' }} />}
        <Box sx={{ flex: 1, minWidth: 200 }}>
          <Typography variant="h6" component="h3" sx={{ fontWeight: 700 }}>{c.name}</Typography>
          <Typography variant="body2" color="text.secondary">
            {[`Level ${c.level} ${[c.gender, c.race, cls.name].filter(Boolean).join(' ')}`, created && `made ${created}`].filter(Boolean).join(' · ')}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {[c.age != null && `${playedLabel(c.age)} played`, c.deaths != null && `${c.deaths.toLocaleString()} ${c.deaths === 1 ? 'death' : 'deaths'}`].filter(Boolean).join(' · ')}
          </Typography>
        </Box>
        <Button variant={main ? 'contained' : 'outlined'} startIcon={main ? <StarIcon /> : <StarOutlineIcon />}
          onClick={() => setPrefs(p => ({ ...p, main: main ? undefined : c.name }))}>
          {main ? 'Your main' : 'Make main'}
        </Button>
      </Stack>

      <Build char={c} specs={specs} />
      <CharacterGoals char={c} ctx={ctx} goals={goals} prefs={prefs} setPrefs={setPrefs} onOpen={onOpen} />
      <Gear gear={c.gear} onPlan={() => setPlanning(true)} />
      {planning && <GearPlanner char={c} specs={specs} onClose={() => setPlanning(false)}
        onCreate={(entries, legendaries) => { setPlanning(false); onCreateGear(entries, legendaries); }} />}
    </Paper>
  );
}

function SubTitle({ children }: { children: string }) {
  return <Typography variant="overline" component="h4" color="text.secondary" sx={{ display: 'block', mt: 2.5, mb: 1, fontWeight: 700 }}>{children}</Typography>;
}

function Build({ char: c, specs }: { char: CharacterSummary; specs?: Record<number, Specialization> | null }) {
  if (!c.build?.specs.length) return null;
  return (
    <>
      <SubTitle>{c.build.name ? `Build: ${c.build.name}` : 'Build'}</SubTitle>
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
        {c.build.specs.map(id => {
          const s = specs?.[id];
          return s ? (
            <Chip key={id} variant={s.elite ? 'filled' : 'outlined'} color={s.elite ? 'primary' : 'default'} label={s.name}
              avatar={<Avatar src={s.icon} alt="" />} sx={{ fontWeight: s.elite ? 700 : 500 }} />
          ) : <Skeleton key={id} variant="rounded" width={110} height={32} />;
        })}
      </Stack>
    </>
  );
}

function CharacterGoals({ char: c, ctx, goals, prefs, setPrefs, onOpen }: Omit<Props, 'professions' | 'specs' | 'onCreateGear'>) {
  const mine = goalsFor(goals, prefs, c.name);
  const others = goals.filter(g => prefs.goals?.[g.id] !== c.name);
  // Goals that suit this character first, then those nobody has
  const choices = [...others].sort((a, b) => Number(goalSuits(b, c)) - Number(goalSuits(a, c)) || Number(!prefs.goals?.[b.id]) - Number(!prefs.goals?.[a.id]));
  const give = (id: string, name: string | null) => setPrefs(p => assignGoal(p, id, name));

  return (
    <>
      <SubTitle>{`${c.name}'s goals`}</SubTitle>
      {mine.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          None yet. Give this character one of your tracked goals, like a legendary for its armor weight or a build for its profession.
        </Typography>
      )}
      {mine.map(g => {
        const s = goalSummary(ctx, g);
        return (
          <Stack key={g.id} direction="row" sx={{ alignItems: 'center', gap: 1.5, py: 0.75 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1 }}>
                <Link component="button" underline="hover" color="inherit" onClick={() => onOpen(g.id)} sx={{ fontWeight: 600, textAlign: 'left' }}>{g.name}</Link>
                <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums', color: s.pct >= 100 ? 'success.main' : 'text.secondary' }}>{s.pct}%</Typography>
              </Stack>
              <Box sx={{ mt: 0.5 }}><Progress value={s.pct} max={100} height={6} /></Box>
            </Box>
            <Tooltip title="Give back to the whole account">
              <IconButton size="small" onClick={() => give(g.id, null)} aria-label={`Take ${g.name} off ${c.name}`}><CloseIcon fontSize="small" /></IconButton>
            </Tooltip>
          </Stack>
        );
      })}
      {choices.length > 0 && (
        <TextField select size="small" label="Give a goal to this character" value="" sx={{ mt: 1, minWidth: 280 }}
          onChange={e => give(e.target.value, c.name)}>
          {choices.map(g => {
            const owner = prefs.goals?.[g.id];
            return (
              <MenuItem key={g.id} value={g.id}>
                <Box>
                  {g.name}
                  {(goalSuits(g, c) || owner) && (
                    <Typography variant="caption" color="text.secondary" component="div">
                      {[goalSuits(g, c) && `Suits a ${c.profession}`, owner && `Now ${owner}'s`].filter(Boolean).join(' · ')}
                    </Typography>
                  )}
                </Box>
              </MenuItem>
            );
          })}
        </TextField>
      )}
      {goals.length === 0 && <Typography variant="body2" color="text.secondary">Track a goal first, then give it to a character here.</Typography>}
    </>
  );
}

function Gear({ gear, onPlan }: { gear?: GearPiece[] | null; onPlan: () => void }) {
  const { loadItems } = useServices();
  const ids = gear ? [...new Set(gear.flatMap(g => [g.id, ...(g.upgrades || []), ...(g.infusions || [])]))] : [];
  const { data: items } = useLoad(ids.length ? () => loadItems(ids) : null, [ids.join()]);

  if (!gear) {
    return (<>
      <SubTitle>Equipment</SubTitle>
      <Alert severity="info">Add the "builds" and "inventories" permissions to your API key to see what this character is wearing.</Alert>
    </>);
  }
  const bySlot = new Map(gear.map(g => [g.slot, g]));
  const column = (title: string, slots: readonly string[]) => (
    <Box>
      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>{title}</Typography>
      {slots.map(slot => <GearRow key={slot} slot={slot} piece={bySlot.get(slot)} items={items} />)}
    </Box>
  );
  const aquatic = GEAR_LAYOUT.aquatic.some(s => bySlot.has(s));
  return (
    <>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
        <SubTitle>Equipment</SubTitle>
        <Button size="small" variant="outlined" startIcon={<BuildIcon />} onClick={onPlan} sx={{ mt: 1.5 }}>Plan gear from a build</Button>
      </Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, columnGap: 3, rowGap: 2 }}>
        {column('Armor', GEAR_LAYOUT.armor)}
        <Box>
          {column('Weapons', GEAR_LAYOUT.weapons.filter(s => bySlot.has(s) || s === 'WeaponA1'))}
          <Box sx={{ mt: 2 }}>{column('Trinkets', GEAR_LAYOUT.trinkets)}</Box>
          {aquatic && <Box sx={{ mt: 2 }}>{column('Underwater', GEAR_LAYOUT.aquatic.filter(s => bySlot.has(s)))}</Box>}
        </Box>
      </Box>
    </>
  );
}

function GearRow({ slot, piece, items }: { slot: string; piece?: GearPiece; items?: Record<number, Item> | null }) {
  const item = piece && items?.[piece.id];
  // The sync names each piece's stats
  const statName = piece?.stats;
  const extras = piece && items ? [...(piece.upgrades || []), ...(piece.infusions || [])].map(id => items[id]?.name).filter(Boolean) : [];
  return (
    <Stack direction="row" sx={{ gap: 1.25, alignItems: 'center', py: 0.6 }}>
      {item ? (
        <Box component="img" src={item.icon} alt="" sx={{ width: 36, height: 36, borderRadius: 0.5, border: 2, borderColor: RARITY[item.rarity] || 'divider', flex: 'none' }} />
      ) : piece && !items ? <Skeleton variant="rounded" width={36} height={36} sx={{ flex: 'none' }} /> : (
        <Box sx={{ width: 36, height: 36, borderRadius: 0.5, border: 1, borderStyle: 'dashed', borderColor: 'divider', flex: 'none' }} />
      )}
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.2 }}>{slotLabel(slot)}</Typography>
        {piece ? (<>
          <Typography variant="body2" noWrap sx={{ fontWeight: 600, color: item ? RARITY[item.rarity] : 'text.primary' }}>
            {item?.name || (items ? 'Unknown item' : '…')}
          </Typography>
          {(statName || extras.length > 0) && (
            <Typography variant="caption" color="text.secondary" component="div" noWrap title={extras.join(', ')}>
              {[statName, ...extras].filter(Boolean).join(' · ')}
            </Typography>
          )}
        </>) : <Typography variant="body2" color="text.disabled">Empty</Typography>}
      </Box>
    </Stack>
  );
}
