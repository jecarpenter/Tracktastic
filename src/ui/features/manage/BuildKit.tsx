import { useState, type HTMLAttributes } from 'react';
import {
  Alert, Autocomplete, Avatar, Box, Button, DialogActions, DialogContent, LinearProgress, MenuItem, Stack, TextField, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import type { BuildSpec, TrackedEntry } from '@/domain/model';
import {
  isTwoHanded, newUnlockGoal, PROFESSIONS, ruleLabel, specExpansion, weaponNeeds, weaponOptions, weaponSetCount,
  type ConsumableOption, type Hand, type RelicOption,
} from '@/domain/builds';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';

type WeaponSet = [string, string];
const EMPTY_SETS: WeaponSet[] = [['', ''], ['', '']];

/** Pick the profession, weapons, relics and consumables a build needs, as one goal. */
export default function BuildKit({ onAdd }: { onAdd: (entry: TrackedEntry) => void }) {
  const { catalogs } = useServices();
  const { data: catalog, error } = useLoad(catalogs.unlockCatalog, []);
  const [name, setName] = useState('');
  const [relics, setRelics] = useState<RelicOption[]>([]);
  const [profession, setProfession] = useState('');
  const [elite, setElite] = useState('');
  const [sets, setSets] = useState<WeaponSet[]>(EMPTY_SETS);
  const [consumables, setConsumables] = useState<ConsumableOption[]>([]);
  const [need, setNeed] = useState(50);

  const elites = (catalog?.specs || []).filter(s => s.profession === profession);
  const eliteSpec = elites.find(s => s.name === elite);
  const build: BuildSpec | null = profession ? { profession, elite: elite || null, sets } : null;
  const needs = build ? weaponNeeds(build) : null;
  const pickProfession = (p: string) => { setProfession(p); setElite(''); setSets(EMPTY_SETS); };

  const count = relics.length + consumables.length + (profession ? 1 : 0);
  const create = () => {
    onAdd(newUnlockGoal(name, { relics, specs: eliteSpec ? [eliteSpec] : [], consumables, build }, need));
    setName(''); setRelics([]); pickProfession(''); setConsumables([]);
  };
  const extra = needs ? [needs.weaponmaster && 'Weaponmaster Training', needs.arsenal && 'Expanded Weapon Proficiency (Astral Ward Arsenal)',
    needs.spear && 'Lowland Spear Training'].filter(Boolean) : [];

  return (
    <>
      <DialogContent sx={{ pt: '16px !important' }}>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Put a build together and Tracktastic checks everything it needs: a character of that profession, the elite
          specialization trained, every weapon usable, the relic unlocked, and enough food and utility.
        </Typography>
        {error && <Alert severity="error" sx={{ mb: 2 }}>Could not load unlocks from the GW2 API: {error}</Alert>}
        {!catalog && !error && <LinearProgress sx={{ mb: 2 }} />}
        <Stack sx={{ gap: 2.5 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2 }}>
            <TextField select label="Profession" value={profession} onChange={e => pickProfession(e.target.value)} sx={{ flex: 1 }}>
              <MenuItem value=""><em>None</em></MenuItem>
              {PROFESSIONS.map(p => <MenuItem key={p} value={p}>{p}</MenuItem>)}
            </TextField>
            <TextField select label="Specialization" value={elite} onChange={e => setElite(e.target.value)} sx={{ flex: 1 }}
              disabled={!profession} helperText={eliteSpec ? specExpansion(elite)?.[1] : ' '}
              slotProps={{ select: { displayEmpty: !!profession }, inputLabel: { shrink: !!profession } }}>
              <MenuItem value="">Core {profession}</MenuItem>
              {elites.map(s => (
                <MenuItem key={s.training} value={s.name}>
                  <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
                    <Avatar src={s.icon} alt="" variant="rounded" sx={{ width: 22, height: 22, bgcolor: 'transparent' }} />
                    {s.name}
                  </Stack>
                </MenuItem>
              ))}
            </TextField>
          </Stack>
          {profession && <WeaponSets key={profession} profession={profession} elite={elite} sets={sets} onChange={setSets} />}
          {extra.length > 0 && (
            <Alert severity="info" icon={false}>
              These weapons also need {extra.join(', ')}. The goal tracks {extra.length === 1 ? 'it' : 'them'} too.
            </Alert>
          )}
          <Autocomplete
            multiple disableCloseOnSelect options={catalog?.relics || []} value={relics} onChange={(_, v) => setRelics(v)}
            groupBy={o => o.set} getOptionLabel={o => o.name} isOptionEqualToValue={(a, b) => a.key === b.key}
            renderOption={({ key, ...props }, o) => <OptionRow key={key} {...props} icon={o.icon} name={o.name} secondary={o.effect || o.hint} />}
            renderInput={p => <TextField {...p} label="Relic" placeholder="Search relics" />}
          />
          <Autocomplete
            multiple disableCloseOnSelect options={catalog?.consumables || []} value={consumables} onChange={(_, v) => setConsumables(v)}
            groupBy={o => o.group || ''} getOptionLabel={o => o.name} isOptionEqualToValue={(a, b) => a.id === b.id}
            renderOption={({ key, ...props }, o) => <OptionRow key={key} {...props} icon={o.icon} name={o.name} secondary={o.effect} />}
            renderInput={p => <TextField {...p} label="Food and utility" placeholder="Search food and utility" />}
          />
          {consumables.length > 0 && (
            <TextField size="small" type="number" label="Keep this many of each" value={need} sx={{ width: 200 }}
              helperText="You can change it per item later" slotProps={{ htmlInput: { min: 1 } }}
              onChange={e => setNeed(Math.max(1, +e.target.value || 1))} />
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, borderTop: 1, borderColor: 'divider', flexWrap: 'wrap', gap: 1 }}>
        <TextField size="small" label="Goal name" placeholder="e.g. Power Willbender" value={name} sx={{ flex: '1 1 220px' }}
          onChange={e => setName(e.target.value)} />
        <Typography variant="body2" color="text.secondary" sx={{ mx: 1 }}>{count} picked</Typography>
        <Button variant="contained" onClick={create} disabled={!count}>Add to my goals</Button>
      </DialogActions>
    </>
  );
}

type OptionRowProps = HTMLAttributes<HTMLLIElement> & { icon?: string; name: string; secondary?: string };

function OptionRow({ icon, name, secondary, ...rest }: OptionRowProps) {
  return (
    <li {...rest}>
      <Stack direction="row" sx={{ gap: 1.5, alignItems: 'center', width: '100%' }}>
        <Avatar src={icon} alt="" variant="rounded" sx={{ width: 28, height: 28, bgcolor: 'transparent' }} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>{name}</Typography>
          {secondary && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{secondary}</Typography>}
        </Box>
      </Stack>
    </li>
  );
}

/** A weapon slot that only offers what the profession can hold in that hand, with what each one needs. */
export function WeaponPick({ label, profession, elite, hand, value, onChange, disabled, placeholder }: {
  label: string; profession: string; elite: string; hand: Hand; value: string;
  onChange: (weapon: string) => void; disabled?: boolean; placeholder?: string;
}) {
  const options = weaponOptions(profession, hand);
  const needs = (rule: string) => (rule === elite ? `Comes with ${elite}`
    : rule !== 'yes' && !['SotO', 'JW'].includes(rule) ? `${rule} weapon · needs ${rule} or Weaponmaster Training` : ruleLabel(rule));
  return (
    <TextField select label={label} value={disabled ? '' : value} onChange={e => onChange(e.target.value)} disabled={disabled}
      sx={{ flex: 1 }} slotProps={{
        select: { displayEmpty: !!placeholder, renderValue: v => (v as string) || placeholder || '' },
        inputLabel: { shrink: !!(value || placeholder) },
      }}>
      <MenuItem value=""><em>None</em></MenuItem>
      {options.map(o => (
        <MenuItem key={o.weapon} value={o.weapon} sx={{ display: 'block' }}>
          {o.weapon}{o.two && hand === 'main' ? ' (two-handed)' : ''}
          {needs(o.rule) && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{needs(o.rule)}</Typography>}
        </MenuItem>
      ))}
    </TextField>
  );
}

/**
 * The weapon sets of a build. Professions that swap in combat get two (the second can stay empty);
 * Elementalists and Engineers get one, and can add a second they swap to out of combat.
 */
export function WeaponSets({ profession, elite, sets, onChange }: {
  profession: string; elite: string; sets: [string, string][]; onChange: (sets: [string, string][]) => void;
}) {
  const swaps = weaponSetCount(profession) > 1;
  const [extra, setExtra] = useState(!!sets[1]?.[0]);
  const shown = swaps || extra ? 2 : 1;
  const set = (i: number, hand: 0 | 1, w: string) => onChange(sets.map((s, n): [string, string] => {
    if (n !== i) return s;
    // A two-hander fills both hands
    return hand === 0 ? [w, isTwoHanded(w) ? '' : s[1]] : [s[0], w];
  }));
  return (
    <Stack sx={{ gap: 1.5 }}>
      {sets.slice(0, shown).map((s, i) => (
        <Box key={i}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
            <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700, flex: 1 }}>
              {shown === 1 ? 'Weapons' : `Weapon set ${i + 1}`}{i === 1 && (swaps ? ' (optional)' : ' (swapped out of combat)')}
            </Typography>
            {i === 1 && !swaps && (
              <Button size="small" onClick={() => { setExtra(false); onChange([sets[0], ['', '']]); }}>Remove</Button>
            )}
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, mt: 0.5 }}>
            <WeaponPick label="Main hand" profession={profession} elite={elite} hand="main" value={s[0]} onChange={w => set(i, 0, w)} />
            <WeaponPick label="Off hand" profession={profession} elite={elite} hand="off" value={s[1]} onChange={w => set(i, 1, w)}
              disabled={isTwoHanded(s[0])} placeholder={isTwoHanded(s[0]) ? 'Two-handed' : ''} />
          </Stack>
        </Box>
      ))}
      {!swaps && !extra && (
        <Box>
          <Button size="small" startIcon={<AddIcon />} onClick={() => setExtra(true)}>Add a second weapon set</Button>
          <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>{profession}s swap to it out of combat</Typography>
        </Box>
      )}
    </Stack>
  );
}
