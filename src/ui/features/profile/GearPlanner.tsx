import { useState } from 'react';
import {
  Alert, Autocomplete, Avatar, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem, Stack,
  TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/CheckCircle';
import type { BuildSpec, CharacterSummary, GearPiece, GearRarity, GearUnlock, Goal, Item, TrackedEntry, UpgradeUnlock } from '@/domain/model';
import { isTwoHanded, newUnlockGoal, RELICS_SECTION, weaponSetCount, type RelicOption } from '@/domain/builds';
import { gearMatch, gearSlots, kitWeapon, sigilCount, type GearGroup, type GearSlot } from '@/domain/gear';
import { gearItems, gearPick, statOptions, type GearIndex } from '@/domain/gearIndex';
import { FEATURED_GOALS } from '@/application/goals';
import type { Specialization } from '@/application/gameInfo';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { WeaponSets } from '../manage/BuildKit';
import { RARITY } from '../inventory/verdicts';

type WeaponSet = [string, string];
const GROUPS: GearGroup[] = ['Armor', 'Weapons', 'Trinkets'];

/**
 * One slot's plan; `item` is a particular ascended item the player wants over the usual one, and `skip`
 * leaves the slot out of the goal (it's already sorted, or not wanted).
 */
interface SlotChoice { rarity: GearRarity; stats?: string; legendary?: number; item?: number; skip?: boolean }
const DEFAULT_CHOICE: SlotChoice = { rarity: 'Ascended' };

interface Props {
  char: CharacterSummary;
  specs?: Record<number, Specialization> | null;
  onClose: () => void;
  /**
   * Adds the build goal (or saves it, when editing), tracks the legendaries it needs, and gives them
   * all to the character. `removed` lists goals the edit made unnecessary.
   */
  onCreate: (entries: TrackedEntry[], legendaryGoals: string[], removed: string[]) => void;
  /** An existing gear goal to change, with its runes and sigils goal. */
  editing?: { goal: Goal; upgrades?: Goal | null };
}

/** The most common of some stats, or Berserker's. */
const mostCommon = (stats: (string | undefined)[]) => {
  const count = new Map<string, number>();
  stats.forEach(st => { if (st) count.set(st, (count.get(st) || 0) + 1); });
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "Berserker's";
};

/** What the planner starts from when editing: the goal's choices, laid back out per slot. */
function startFrom(goal: Goal, upgrades?: Goal | null) {
  const gear = (goal.unlocks || []).filter((u): u is GearUnlock => u.kind === 'gear');
  const group = new Map(gearSlots(goal.build!).map(s => [s.slot, s.group]));
  const groupStats = Object.fromEntries(GROUPS.map(g => [g, mostCommon(gear.filter(u => group.get(u.slot) === g && u.rarity !== 'Legendary').map(u => u.stats))])) as Record<GearGroup, string>;
  const choices: Record<string, SlotChoice> = Object.fromEntries(gear.map(u => [u.slot, u.rarity === 'Legendary'
    ? { rarity: u.rarity, legendary: u.itemId }
    : { rarity: u.rarity, ...(u.itemId && { item: u.itemId }), ...(u.stats && u.stats !== groupStats[group.get(u.slot) || 'Armor'] && { stats: u.stats }) }]));
  // Slots the goal left out stay left out
  group.forEach((_, slot) => { if (!choices[slot]) choices[slot] = { rarity: 'Ascended', skip: true }; });
  // Runes and sigils live on the gear goal now; older goals kept them in a goal of their own
  const ups = [...(goal.unlocks || []), ...(upgrades?.unlocks || [])].filter((u): u is UpgradeUnlock => u.kind === 'upgrade');
  const rune = ups.find(u => u.upgradeType === 'Rune');
  const sigils: Record<string, [number, string][]> = {};
  ups.filter(u => u.upgradeType === 'Sigil').forEach(u => u.slots.forEach(s => (sigils[s] ||= []).push([u.itemId, u.name])));
  const relicAch = goal.sections.find(s => s.title === RELICS_SECTION)?.achievements[0];
  const relicBit = relicAch != null ? goal.only?.[relicAch]?.[0] : undefined;
  return {
    groupStats, choices, sigils,
    rune: rune ? [rune.itemId, rune.name] as [number, string] : null,
    relic: relicAch != null && relicBit != null ? { ach: relicAch, bit: relicBit } : null,
  };
}

// Legendary armor goals cover a whole set, named by a word every piece shares ("Mistforged Triumphant Hero's Faceguard")
const ARMOR_SETS: [word: string, goalId: string][] = [
  ['Envoy', 'leg-envoy-armor'], ['Triumphant', 'leg-triumphant-armor'], ['Glorious', 'leg-glorious-armor'], ['Obsidian', 'leg-obsidian-armor'],
];

/** The legendary goal that makes an item: by its id, or for armor, the set it belongs to. */
export function legendaryGoal(itemId: number, itemName?: string): Goal | undefined {
  const set = itemName && ARMOR_SETS.find(([word]) => itemName.includes(word))?.[1];
  return FEATURED_GOALS.find(g => g.itemId === itemId || g.itemIds?.includes(itemId) || g.id === set);
}

/**
 * Plan a character's gear the way a build guide lays it out: stats for armor, trinkets and weapons,
 * ascended or legendary per slot, runes, sigils and a relic. It becomes one build goal for the
 * character, and the legendaries picked become goals of their own.
 */
export default function GearPlanner({ char: c, specs, onClose, onCreate, editing }: Props) {
  const [start] = useState(() => (editing?.goal.build ? startFrom(editing.goal, editing.upgrades) : null));
  const { loadGearIndex, loadItems, catalogs } = useServices();
  const { data: index, error } = useLoad(loadGearIndex, []);
  const { data: catalog } = useLoad(catalogs.unlockCatalog, []);
  const elites = (catalog?.specs || []).filter(s => s.profession === c.profession);
  const wornElite = (c.build?.specs || []).map(id => specs?.[id]).find(s => s?.elite)?.name || '';

  const worn = new Map((c.gear || []).map(p => [p.slot, p]));
  const wornWeapon = (slot: string) => { const t = worn.get(slot)?.type; return t ? kitWeapon(t) : ''; };
  const [elite, setElite] = useState(editing?.goal.build ? editing.goal.build.elite || '' : wornElite);
  const [sets, setSets] = useState<WeaponSet[]>(() => editing?.goal.build ? editing.goal.build.sets.map((s): WeaponSet => [s[0], s[1]]) : [
    [wornWeapon('WeaponA1'), isTwoHanded(wornWeapon('WeaponA1')) ? '' : wornWeapon('WeaponA2')],
    // Professions that can't swap in combat start with one set; a second is added by choice
    weaponSetCount(c.profession) > 1 ? [wornWeapon('WeaponB1'), isTwoHanded(wornWeapon('WeaponB1')) ? '' : wornWeapon('WeaponB2')] : ['', ''],
  ]);
  const build: BuildSpec = { profession: c.profession, elite: elite || null, sets };
  const slots = gearSlots(build);

  // Stats per group, each slot ascended unless it's already legendary
  const [groupStats, setGroupStats] = useState<Record<GearGroup, string>>(() => start?.groupStats
    || Object.fromEntries(GROUPS.map(g => [g, mostCommon(slots.filter(s => s.group === g).map(s => worn.get(s.slot)?.stats))])) as Record<GearGroup, string>);
  const [choices, setChoices] = useState<Record<string, SlotChoice>>(() => start?.choices || Object.fromEntries((c.gear || []).map(p => [p.slot,
    p.rarity === 'Legendary' ? { rarity: 'Legendary' as const, legendary: p.id } : { rarity: 'Ascended' as const }])));
  const choice = (s: GearSlot): SlotChoice => choices[s.slot] || DEFAULT_CHOICE;
  const setChoice = (slot: string, ch: Partial<SlotChoice>) => setChoices(prev => ({ ...prev, [slot]: { ...(prev[slot] || DEFAULT_CHOICE), ...ch } }));
  const setSkips = (skip: (slot: string) => boolean) =>
    setChoices(prev => Object.fromEntries(slots.map(s => [s.slot, { ...(prev[s.slot] || DEFAULT_CHOICE), skip: skip(s.slot) }])));

  const [rune, setRune] = useState<[number, string] | null>(start?.rune || null);
  const [sigils, setSigils] = useState<Record<string, ([number, string] | null)[]>>(start?.sigils || {});
  // The relic by achievement bit, so a goal's pick can be found once the catalog loads
  const [relicRef, setRelicRef] = useState<{ ach: number; bit: number } | null>(start?.relic || null);
  const relic = (relicRef && catalog?.relics.find(r => r.ach === relicRef.ach && r.bit === relicRef.bit)) || null;
  const setRelic = (r: RelicOption | null) => setRelicRef(r ? { ach: r.ach, bit: r.bit } : null);
  const [name, setName] = useState(editing?.goal.name || '');

  // Names and icons for the legendaries on offer and what's worn now
  const legendaryIds = index ? [...new Set(slots.flatMap(s => index.legendary[s.type] || []))] : [];
  const statsFor = (s: GearSlot) => choice(s).stats || groupStats[s.group];
  // And the ascended items each tracked slot could be, for its Item list
  const itemChoices = (s: GearSlot) => (index && choice(s).rarity === 'Ascended' && !choice(s).skip ? gearItems(index, s.type, 'Ascended', statsFor(s)) : []);
  const lookIds = [...legendaryIds, ...(c.gear || []).map(p => p.id), ...slots.flatMap(itemChoices)];
  const { data: items } = useLoad(index ? () => loadItems(lookIds) : null, [lookIds.join()]);

  const planned = slots.map((s): GearUnlock => {
    const ch = choice(s);
    const stats = ch.rarity === 'Legendary' ? undefined : statsFor(s);
    const legendary = ch.rarity === 'Legendary' ? ch.legendary : undefined;
    const goal = legendary ? legendaryGoal(legendary, items?.[legendary]?.name) : undefined;
    // A particular item the player picked, while it still fits the slot's stats; otherwise the usual one
    const options = index && stats ? gearItems(index, s.type, ch.rarity, stats) : [];
    const itemId = ch.item && options.includes(ch.item) ? ch.item : options[0];
    return {
      kind: 'gear', slot: s.slot, type: s.type, rarity: ch.rarity, character: c.name,
      ...(stats && { stats }),
      ...(legendary ? { itemId: legendary, itemName: items?.[legendary]?.name } : itemId ? { itemId } : {}),
      ...(goal && { goalId: goal.id }),
    };
  });
  // Only the pieces being tracked go in the goal
  const tracked = (slot: string) => !choices[slot]?.skip;
  const unlocks = planned.filter(u => tracked(u.slot));
  // Pieces already worn the way the plan wants them
  const sorted = new Set(planned.filter(u => worn.get(u.slot) && !gearMatch(u, worn.get(u.slot))).map(u => u.slot));
  const onlyMissing = () => setSkips(slot => sorted.has(slot));
  const trackAll = () => setSkips(() => false);

  const missingLegendary = unlocks.filter(u => u.rarity === 'Legendary' && !u.itemId);
  const create = () => {
    const eliteSpec = elites.find(s => s.name === elite);
    // Runes and sigils ride along on the gear goal, in a list of their own below the pieces
    const upgrades: UpgradeUnlock[] = [];
    const add = (id: number, name: string, type: UpgradeUnlock['upgradeType'], slot: string) => {
      const found = upgrades.find(u => u.itemId === id);
      if (found) found.slots.push(slot);
      else upgrades.push({ kind: 'upgrade', itemId: id, name, upgradeType: type, slots: [slot], character: c.name });
    };
    if (rune) slots.filter(s => s.group === 'Armor' && tracked(s.slot)).forEach(s => add(rune[0], rune[1], 'Rune', s.slot));
    slots.filter(s => s.group === 'Weapons' && tracked(s.slot)).forEach(s => (sigils[s.slot] || []).slice(0, sigilCount(s.weapon))
      .forEach(x => x && add(x[0], x[1], 'Sigil', s.slot)));
    const goal = newUnlockGoal(name || `${c.name}'s ${elite || c.profession} gear`,
      { build, gear: unlocks, upgrades, relics: relic ? [relic] : [], specs: eliteSpec ? [eliteSpec] : [] }, 1);
    // Editing keeps the goal's id, so ticks and vendor picks carry over; an older separate runes goal folds in
    const saved = { ...goal, ...(editing && { id: editing.goal.id }) };
    const old = editing?.upgrades;
    onCreate([saved], [...new Set(unlocks.flatMap(u => (u.goalId ? [u.goalId] : [])))], old ? [old.id] : []);
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="lg" scroll="paper">
      <DialogTitle>{editing ? `Edit ${c.name}'s gear` : `Plan ${c.name}'s gear`}</DialogTitle>
      <DialogContent dividers>
        {editing ? (
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Change anything below and save. The goal keeps its ticks and the vendors you picked for each piece.
          </Typography>
        ) : (
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Copy a build guide here: the stats for each part of the gear, ascended or legendary per slot, and the rune,
          sigils and relic. Tracktastic checks what {c.name} wears against it and says how to get the rest, recipes included.
          Any legendaries you pick become goals of their own.
        </Typography>
        )}
        {error && <Alert severity="error" sx={{ mb: 2 }}>Couldn't load the gear list: {error}</Alert>}
        {!index && !error && <LinearProgress sx={{ mb: 2 }} />}
        {index && (
          <Stack sx={{ gap: 2.5 }}>
            <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: 2 }}>
              <TextField select label="Specialization" value={elite} onChange={e => setElite(e.target.value)} sx={{ flex: 1 }}
                slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
                <MenuItem value="">Core {c.profession}</MenuItem>
                {elites.map(s => <MenuItem key={s.training} value={s.name}>{s.name}</MenuItem>)}
              </TextField>
              <Autocomplete sx={{ flex: 2 }} options={catalog?.relics || []} value={relic} onChange={(_, v) => setRelic(v)}
                groupBy={o => o.set} getOptionLabel={o => o.name} isOptionEqualToValue={(a, b) => a.key === b.key}
                renderInput={p => <TextField {...p} label="Relic" placeholder="Search relics" />} />
            </Stack>

            <WeaponSets profession={c.profession} elite={elite} sets={sets} onChange={setSets} />

            <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: 2 }}>
              {GROUPS.map(g => {
                const options = statOptions(index, slots.filter(s => s.group === g).map(s => s.type));
                return (
                  <Autocomplete key={g} sx={{ flex: 1 }} disableClearable options={options} value={groupStats[g]}
                    onChange={(_, v) => setGroupStats(prev => ({ ...prev, [g]: v }))}
                    renderInput={p => <TextField {...p} label={`${g} stats`} />} />
                );
              })}
            </Stack>
            <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: 2 }}>
              <Autocomplete sx={{ flex: 1 }} options={index.runes} value={rune} onChange={(_, v) => setRune(v)}
                getOptionLabel={o => o[1]} isOptionEqualToValue={(a, b) => a[0] === b[0]}
                renderInput={p => <TextField {...p} label="Rune (all six armor pieces)" placeholder="Superior Rune of…" />} />
            </Stack>

            <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Typography variant="body2" color="text.secondary" sx={{ flex: 1, minWidth: 220 }}>
                Tracking {unlocks.length} of {slots.length} pieces. Untick a piece to leave it out, so the goal only shows what you're still chasing.
              </Typography>
              <Button size="small" onClick={onlyMissing} disabled={!sorted.size}>
                Only what {c.name} still needs{sorted.size ? ` (skip ${sorted.size})` : ''}
              </Button>
              <Button size="small" onClick={trackAll} disabled={unlocks.length === slots.length}>Track all</Button>
            </Stack>
            {GROUPS.map(g => (
              <Box key={g}>
                <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>{g}</Typography>
                {slots.filter(s => s.group === g).map(s => (
                  <SlotRow key={s.slot} slot={s} choice={choice(s)} stats={statsFor(s)} groupStats={groupStats[g]} index={index} items={items}
                    sorted={sorted.has(s.slot)} wearing={worn.get(s.slot)} itemChoices={itemChoices(s)}
                    item={planned.find(u => u.slot === s.slot)?.itemId} statsOptions={statOptions(index, [s.type], choice(s).rarity === 'Exotic' ? 'Exotic' : 'Ascended')}
                    sigils={sigils[s.slot] || []} onSigils={v => setSigils(prev => ({ ...prev, [s.slot]: v }))}
                    onChange={ch => setChoice(s.slot, ch)} />
                ))}
              </Box>
            ))}
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, flexWrap: 'wrap', gap: 1 }}>
        <TextField size="small" label="Build name" placeholder={`${c.name}'s ${elite || c.profession} gear`} value={name}
          onChange={e => setName(e.target.value)} sx={{ flex: '1 1 260px' }} />
        {missingLegendary.length > 0 && <Typography variant="body2" color="warning.main">Pick which legendary for {missingLegendary.length} slot{missingLegendary.length === 1 ? '' : 's'}</Typography>}
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={create} disabled={!index || missingLegendary.length > 0}>{editing ? 'Save changes' : 'Create the goal'}</Button>
      </DialogActions>
    </Dialog>
  );
}

function SlotRow({ slot: s, choice: ch, stats, groupStats, statsOptions, index, items, sorted: ok, wearing, itemChoices, item, sigils, onSigils, onChange }: {
  slot: GearSlot; choice: SlotChoice; stats: string; groupStats: string; statsOptions: string[];
  index: GearIndex; items?: Record<number, Item> | null;
  /** Already worn the way the plan wants it. */
  sorted: boolean;
  wearing?: GearPiece;
  /** The ascended items the slot could be, the usual pick first, and the one planned. */
  itemChoices: number[]; item?: number;
  sigils: ([number, string] | null)[]; onSigils: (v: ([number, string] | null)[]) => void; onChange: (ch: Partial<SlotChoice>) => void;
}) {
  const legendaries = index.legendary[s.type] || [];
  // Some items share a name (an older copy, a stat-select twin): list each name once
  const options = itemChoices.filter((id, i, all) => !items?.[id] || all.findIndex(x => items?.[x]?.name === items[id].name) === i);
  const worn = wearing && items?.[wearing.id];
  const noItem = ch.rarity !== 'Legendary' && !gearPick(index, s.type, ch.rarity, stats);
  return (
    <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: 1.5, py: 1, alignItems: { md: 'center' }, borderBottom: 1, borderColor: 'divider' }}>
      <Tooltip title={ch.skip ? 'Track this piece' : 'Leave this piece out of the goal'}>
        <Checkbox checked={!ch.skip} onChange={e => onChange({ skip: !e.target.checked })} sx={{ p: 0.5, alignSelf: { xs: 'flex-start', md: 'center' } }}
          slotProps={{ input: { 'aria-label': `Track ${s.label}` } }} />
      </Tooltip>
      <Box sx={{ width: { md: 230 }, flex: 'none', minWidth: 0, opacity: ch.skip ? 0.6 : 1 }}>
        <Typography sx={{ fontWeight: 600 }}>{s.label}</Typography>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 0.5, minWidth: 0 }}>
          {ok && <Tooltip title="Already wearing this"><CheckIcon color="success" sx={{ fontSize: 16 }} /></Tooltip>}
          <Typography variant="caption" noWrap sx={{ color: worn ? RARITY[worn.rarity] : 'text.disabled' }}>
            {worn ? `${worn.name}${wearing?.stats && wearing.rarity !== 'Legendary' ? ` · ${wearing.stats}` : ''}` : 'Nothing worn'}
          </Typography>
        </Stack>
      </Box>
      {ch.skip ? (
        <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>Not tracked{ok ? `: already worn the way you want it` : ''}</Typography>
      ) : <>
      <ToggleButtonGroup size="small" exclusive value={ch.rarity} onChange={(_, v: GearRarity | null) => v && onChange({ rarity: v })} sx={{ flex: 'none' }}>
        <ToggleButton value="Exotic">Exotic</ToggleButton>
        <ToggleButton value="Ascended">Ascended</ToggleButton>
        <ToggleButton value="Legendary" disabled={!legendaries.length}>Legendary</ToggleButton>
      </ToggleButtonGroup>
      {ch.rarity === 'Legendary' ? (
        <TextField select size="small" label="Which legendary" value={ch.legendary || ''} sx={{ flex: 1, minWidth: 200 }}
          onChange={e => onChange({ legendary: +e.target.value })}>
          {legendaries.map(id => (
            <MenuItem key={id} value={id}>
              <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
                {items?.[id]?.icon && <Avatar src={items[id].icon} variant="rounded" sx={{ width: 22, height: 22 }} />}
                {items?.[id]?.name || `Item ${id}`}
              </Stack>
            </MenuItem>
          ))}
        </TextField>
      ) : (
        <Autocomplete size="small" sx={{ flex: 1, minWidth: 200 }} disableClearable options={statsOptions} value={stats}
          onChange={(_, v) => onChange({ stats: v === groupStats ? undefined : v })}
          renderInput={p => <TextField {...p} label="Stats" error={noItem}
            helperText={noItem ? `No ${ch.rarity.toLowerCase()} ${s.label.toLowerCase()} with these stats` : undefined} />} />
      )}
      {/* Ascended slots with more than one item to choose from: which one to go for */}
      {options.length > 1 && (
        <Autocomplete size="small" sx={{ flex: 1.3, minWidth: 220 }} disableClearable options={options} value={item ?? options[0]}
          getOptionLabel={id => items?.[id]?.name || `Item ${id}`}
          onChange={(_, v) => onChange({ item: v === itemChoices[0] ? undefined : v })}
          renderOption={({ key, ...props }, id) => (
            <Box component="li" key={key} {...props} sx={{ gap: 1 }}>
              {items?.[id]?.icon && <Avatar src={items[id].icon} variant="rounded" sx={{ width: 22, height: 22 }} />}
              {items?.[id]?.name || `Item ${id}`}
              {id === itemChoices[0] && <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto' }}>Usual pick</Typography>}
            </Box>
          )}
          renderInput={p => <TextField {...p} label="Item" />} />
      )}
      {s.group === 'Weapons' && Array.from({ length: sigilCount(s.weapon) }, (_, n) => (
        <Autocomplete key={n} size="small" sx={{ flex: 1, minWidth: 180 }} options={index.sigils} value={sigils[n] || null}
          getOptionLabel={o => o[1].replace('Superior ', '')} isOptionEqualToValue={(a, b) => a[0] === b[0]}
          onChange={(_, v) => { const next = [...sigils]; next[n] = v; onSigils(next); }}
          renderInput={p => <TextField {...p} label={sigilCount(s.weapon) > 1 ? `Sigil ${n + 1}` : 'Sigil'} />} />
      ))}
      </>}
    </Stack>
  );
}
