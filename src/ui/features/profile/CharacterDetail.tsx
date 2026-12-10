import { useState, type ReactNode } from 'react';
import { Alert, Avatar, Box, Button, Chip, IconButton, Link, MenuItem, Paper, Skeleton, Stack, Tab, Tabs, TextField, Tooltip, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/CheckCircle';
import StarIcon from '@mui/icons-material/Star';
import StarOutlineIcon from '@mui/icons-material/StarBorder';
import CloseIcon from '@mui/icons-material/Close';
import BuildIcon from '@mui/icons-material/HandymanOutlined';
import type { CharacterSummary, GearPiece, GearUnlock, Goal, Item, ProgressContext, TrackedEntry, UpgradeUnlock } from '@/domain/model';
import { gearState, gearTitle, upgradeState, type GearState } from '@/domain/gear';
import { doneRowSx } from '../../shared/celebrate';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { buildCharacter, buildLabel, isGearGoal } from '@/domain/builds';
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
  // Tabs: what the character wears now with all its goals, then one per build it's working toward
  const builds = goals.filter(g => isGearGoal(g) && buildCharacter(g) === c.name && !g.completedAt);
  const [tab, setTab] = useState('equipped');
  const build = builds.find(g => g.id === tab);
  // The elite spec in play: the build's on its tab, what the character runs now otherwise
  const eliteOf = (g: Goal) => Object.values(specs || {}).find(s => s.elite && s.name === g.build?.elite);
  const elite = build ? eliteOf(build) : c.build?.specs.map(id => specs?.[id]).find(s => s?.elite);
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

      <EliteSpec spec={elite} />
      {builds.length > 0 && (
        <Tabs value={build ? build.id : 'equipped'} onChange={(_, v: string) => setTab(v)} variant="scrollable" allowScrollButtonsMobile
          sx={{ mt: 2.5, borderBottom: 1, borderColor: 'divider', minHeight: 40, '& .MuiTab-root': { minHeight: 40 } }}>
          <Tab value="equipped" label="Equipped now" />
          {builds.map(g => {
            // The build's elite spec icon, where it has one
            const icon = eliteOf(g)?.profession_icon;
            return <Tab key={g.id} value={g.id} label={buildLabel(g, c.name)} iconPosition="start"
              icon={icon ? <Box component="img" src={icon} alt="" sx={{ width: 20, height: 20 }} /> : undefined} />;
          })}
        </Tabs>
      )}
      {build ? <BuildTab goal={build} ctx={ctx} goals={goals} onOpen={onOpen} /> : (<>
        <CharacterGoals char={c} ctx={ctx} goals={goals} prefs={prefs} setPrefs={setPrefs} onOpen={onOpen} />
        <Gear gear={c.gear} onPlan={() => setPlanning(true)} />
      </>)}
      {planning && <GearPlanner char={c} specs={specs} onClose={() => setPlanning(false)}
        onCreate={(entries, legendaries) => { setPlanning(false); onCreateGear(entries, legendaries); }} />}
    </Paper>
  );
}

function SubTitle({ children }: { children: string }) {
  return <Typography variant="overline" component="h4" color="text.secondary" sx={{ display: 'block', mt: 2.5, mb: 1, fontWeight: 700 }}>{children}</Typography>;
}

/** The elite specialization, the part of a build people pick it by. */
function EliteSpec({ spec }: { spec?: Specialization }) {
  if (!spec) return null;
  return (
    <Chip color="primary" label={spec.name} avatar={<Avatar src={spec.icon} alt="" />} sx={{ mt: 2, fontWeight: 700 }} />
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
      {mine.map(g => (
        <GoalLine key={g.id} goal={g} ctx={ctx} onOpen={onOpen}>
          <Tooltip title="Give back to the whole account">
            <IconButton size="small" onClick={() => give(g.id, null)} aria-label={`Take ${g.name} off ${c.name}`}><CloseIcon fontSize="small" /></IconButton>
          </Tooltip>
        </GoalLine>
      ))}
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

/** A goal with its progress, opening its page; `children` adds buttons at the end. */
function GoalLine({ goal: g, ctx, onOpen, children }: { goal: Goal; ctx: ProgressContext; onOpen: (goalId: string) => void; children?: ReactNode }) {
  const s = goalSummary(ctx, g);
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, py: 0.75 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1 }}>
          <Link component="button" underline="hover" color="inherit" onClick={() => onOpen(g.id)} sx={{ fontWeight: 600, textAlign: 'left' }}>{g.name}</Link>
          <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums', color: s.pct >= 100 ? 'success.main' : 'text.secondary' }}>{s.pct}%</Typography>
        </Stack>
        <Box sx={{ mt: 0.5 }}><Progress value={s.pct} max={100} height={6} /></Box>
      </Box>
      {children}
    </Stack>
  );
}

/**
 * One build the character is working toward: the gear it plans, slot by slot, with what's still missing,
 * and the goals behind it (the build itself and the legendaries it asks for).
 */
function BuildTab({ goal, ctx, goals, onOpen }: { goal: Goal; ctx: ProgressContext; goals: Goal[]; onOpen: (goalId: string) => void }) {
  const { loadItems } = useServices();
  const gear = (goal.unlocks || []).filter((u): u is GearUnlock => u.kind === 'gear');
  const upgrades = (goal.unlocks || []).filter((u): u is UpgradeUnlock => u.kind === 'upgrade');
  const states = new Map(gear.map(u => [u.slot, gearState(ctx, goal, u)]));
  const missing = gear.filter(u => !states.get(u.slot)!.done);
  const slotted = upgrades.filter(u => upgradeState(ctx, goal, u).done).length;
  const ids = [...new Set(gear.flatMap(u => (u.itemId ? [u.itemId] : [])))];
  const { data: items } = useLoad(ids.length ? () => loadItems(ids) : null, [ids.join()]);
  const legendaries = [...new Set(gear.flatMap(u => (u.goalId ? [u.goalId] : [])))].flatMap(id => goals.filter(g => g.id === id));
  const bySlot = new Map(gear.map(u => [u.slot, u]));
  const column = (title: string, slots: readonly string[]) => {
    const rows = slots.flatMap(s => (bySlot.has(s) ? [bySlot.get(s)!] : []));
    return rows.length > 0 && (
      <Box>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>{title}</Typography>
        {rows.map(u => <PlannedRow key={u.slot} unlock={u} st={states.get(u.slot)!} items={items} />)}
      </Box>
    );
  };

  return (
    <>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mt: 2 }}>
        <Box sx={{ flex: 1, minWidth: 240 }}>
          <Typography sx={{ fontWeight: 600 }}>
            {gear.length - missing.length} of {gear.length} pieces ready
            {upgrades.length > 0 && ` · ${slotted} of ${upgrades.length} runes and sigils slotted`}
          </Typography>
          <Typography variant="body2" color={missing.length ? 'text.secondary' : 'success.main'}>
            {missing.length ? `Still missing: ${missingLabels(missing)}` : 'Every piece is on.'}
          </Typography>
        </Box>
        <Button variant="contained" endIcon={<ChevronRightIcon />} onClick={() => onOpen(goal.id)}>Track this build</Button>
      </Stack>

      <SubTitle>Gear for this build</SubTitle>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, columnGap: 3, rowGap: 2 }}>
        {column('Armor', GEAR_LAYOUT.armor)}
        <Box>
          {column('Weapons', GEAR_LAYOUT.weapons)}
          <Box sx={{ mt: 2 }}>{column('Trinkets', GEAR_LAYOUT.trinkets)}</Box>
        </Box>
      </Box>

      <SubTitle>Goals for this build</SubTitle>
      {[goal, ...legendaries].map(g => <GoalLine key={g.id} goal={g} ctx={ctx} onOpen={onOpen} />)}
    </>
  );
}

/** A slot as the build plans it: the piece to have, and whether it's on yet or what's in the way. */
function PlannedRow({ unlock: u, st, items }: { unlock: GearUnlock; st: GearState; items?: Record<number, Item> | null }) {
  const item = u.itemId ? items?.[u.itemId] : undefined;
  const status = st.done ? 'On' : st.owned ? 'In storage or the Legendary Armory: equip it' : st.reason || 'Not on yet';
  return (
    <Stack direction="row" sx={[{ gap: 1.25, alignItems: 'center', py: 0.6, px: 0.75, borderRadius: 1 }, doneRowSx(st.done)]}>
      {item ? (
        <Box component="img" src={item.icon} alt="" sx={{ width: 36, height: 36, borderRadius: 0.5, border: 2, borderColor: RARITY[item.rarity] || 'divider', flex: 'none', opacity: st.done ? 1 : 0.75 }} />
      ) : <Box sx={{ width: 36, height: 36, borderRadius: 0.5, border: 1, borderStyle: 'dashed', borderColor: 'divider', flex: 'none' }} />}
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="caption" color="text.secondary" component="div" sx={{ lineHeight: 1.2 }}>{slotLabel(u.slot)}</Typography>
        <Typography variant="body2" noWrap sx={{ fontWeight: 600, color: item ? RARITY[item.rarity] : 'text.primary' }}>
          {item?.name || u.itemName || gearTitle(u)}
        </Typography>
        <Typography variant="caption" component="div" noWrap sx={{ color: st.done ? 'success.main' : 'warning.main' }}>
          {[u.rarity !== 'Legendary' && u.stats, status].filter(Boolean).join(' · ')}
        </Typography>
      </Box>
      {st.done && <CheckIcon color="success" fontSize="small" />}
    </Stack>
  );
}

/** "Helm, Ring ×2": each missing slot once, with how many. */
function missingLabels(gear: GearUnlock[]): string {
  const counts = new Map<string, number>();
  for (const u of gear) counts.set(slotLabel(u.slot), (counts.get(slotLabel(u.slot)) || 0) + 1);
  return [...counts].map(([label, n]) => (n > 1 ? `${label} ×${n}` : label)).join(', ');
}
