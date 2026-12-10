import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import type { AccountSnapshot, BuildSpec, CharacterSummary, Goal, ItemUnlock, TrackedEntry } from '@/domain/model';
import { newUnlockGoal, separateUpgradesGoal } from '@/domain/builds';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { WeaponSets } from '../manage/BuildKit';
import GearPlanner from '../profile/GearPlanner';

type WeaponSet = [string, string];

interface Props {
  goal: Goal;
  /** Every tracked goal, to find a gear goal's runes and sigils. */
  goals: Goal[];
  account?: AccountSnapshot | null;
  onClose: () => void;
  /** Saves the edited goals (same ids), with any legendaries to track and goals no longer needed. */
  onSave: (character: string | undefined, entries: TrackedEntry[], legendaryGoals: string[], removed: string[]) => void;
}

/**
 * Change a build goal you made. A gear goal reopens the gear planner with its choices; a plain build
 * goal edits its specialization and weapons. The goal keeps its id, so ticks carry over.
 */
export default function EditBuild({ goal, goals, account, onClose, onSave }: Props) {
  const gear = goal.unlocks?.find(u => u.kind === 'gear');
  if (gear && gear.kind === 'gear') {
    const who = gear.character;
    const char: CharacterSummary = account?.characters?.find(c => c.name === who)
      || { name: who || 'Your character', profession: goal.build!.profession, level: 80, crafting: [], gear: null };
    const upgrades = separateUpgradesGoal(goal, goals);
    return (
      <GearPlanner char={char} editing={{ goal, upgrades }} onClose={onClose}
        onCreate={(entries, legendaries, removed) => onSave(who, entries, legendaries, removed)} />
    );
  }
  return <BuildEditor goal={goal} onClose={onClose} onSave={entry => onSave(undefined, [entry], [], [])} />;
}

/** Specialization and weapons for a build goal made in Manage goals; its relics and consumables stay. */
function BuildEditor({ goal, onClose, onSave }: { goal: Goal; onClose: () => void; onSave: (entry: TrackedEntry) => void }) {
  const { catalogs } = useServices();
  const { data: catalog } = useLoad(catalogs.unlockCatalog, []);
  const b = goal.build!;
  const [elite, setElite] = useState(b.elite || '');
  const [sets, setSets] = useState<WeaponSet[]>(() => b.sets.map((s): WeaponSet => [s[0], s[1]]));
  const [name, setName] = useState(goal.name);
  const elites = (catalog?.specs || []).filter(s => s.profession === b.profession);

  const save = () => {
    const build: BuildSpec = { profession: b.profession, elite: elite || null, sets };
    // The relics it tracks, found again by their achievement bits
    const relics = (catalog?.relics || []).filter(r => goal.only?.[r.ach]?.includes(r.bit));
    const items = (goal.unlocks || []).filter((u): u is ItemUnlock => u.kind === 'item');
    const spec = elites.find(s => s.name === elite);
    // A name that just said the old spec follows the new one, unless it was changed here
    const named = name.trim() && (name !== goal.name || goal.name !== `${b.elite || 'Core'} ${b.profession}`) ? name.trim() : '';
    const next = newUnlockGoal(named, {
      build, relics, specs: spec ? [spec] : [], consumables: items.map(({ kind: _k, need: _n, ...rest }) => rest),
    }, items[0]?.need || 1);
    onSave({ ...next, id: goal.id });
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Edit {goal.name}</DialogTitle>
      <DialogContent dividers>
        <Stack sx={{ gap: 2 }}>
          <TextField label="Build name" value={name} onChange={e => setName(e.target.value)} placeholder={`${elite || 'Core'} ${b.profession}`}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { maxLength: 80 } }} />
          <TextField select label="Specialization" value={elite} onChange={e => setElite(e.target.value)}
            slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
            <MenuItem value="">Core {b.profession}</MenuItem>
            {elites.map(s => <MenuItem key={s.training} value={s.name}>{s.name}</MenuItem>)}
          </TextField>
          <WeaponSets profession={b.profession} elite={elite} sets={sets} onChange={setSets} />
          <Typography variant="body2" color="text.secondary">Relics and consumables on this goal stay as they are.</Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={!catalog}>Save changes</Button>
      </DialogActions>
    </Dialog>
  );
}
