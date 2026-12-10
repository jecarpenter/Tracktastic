import type { ReactNode } from 'react';
import { Avatar, Box, Chip, List, ListItem, Paper, Stack, TextField, Typography } from '@mui/material';
import GearList from './GearList';
import type { CraftUnlock, Goal, ItemUnlock, MasteryUnlock, ProgressContext, SpecUnlock, Unlock } from '@/domain/model';
import { craftState, itemState, masteryState, specState } from '@/domain/progress';
import { doneLast, doneRowSx, strikeSx, TickBox } from '../../shared/celebrate';
import { SourceChip, WikiButton } from '../../shared/common';
import type { GoalViewProps, SetManual } from '../../types';

const WEAPON_LABEL: Record<string, string> = { LongBow: 'Longbow', ShortBow: 'Short bow', Harpoon: 'Spear', Speargun: 'Harpoon gun' };

/** Elite specs and consumables on a build goal. */
export default function UnlockList({ goal, ctx, setManualValue }: GoalViewProps) {
  const unlocks = goal.unlocks || [];
  const specs = unlocks.filter((u): u is SpecUnlock => u.kind === 'spec');
  const items = unlocks.filter((u): u is ItemUnlock => u.kind === 'item');
  const masteries = unlocks.filter((u): u is MasteryUnlock => u.kind === 'mastery');
  const crafts = unlocks.filter((u): u is CraftUnlock => u.kind === 'craft');
  // Marks each row for the plan's Show button, which keys unlocks by their place in the goal
  const fk = (u: Unlock) => `u:${unlocks.indexOf(u)}`;
  return (
    <>
      <GearList goal={goal} ctx={ctx} setManualValue={setManualValue} fk={fk} />
      {specs.length > 0 && (
        <Section title="Elite specializations">
          {specs.map((u, i) => <SpecRow key={u.training} fk={fk(u)} u={u} goal={goal} ctx={ctx} setManualValue={setManualValue} divider={i < specs.length - 1} />)}
        </Section>
      )}
      {masteries.length > 0 && (
        <Section title="Masteries">
          {doneLast(masteries, u => masteryState(ctx, u)).map(({ item: u, st }, i) => {
            const fromApi = st.api >= u.levels;
            return (
              <ListItem key={u.id} data-focus={fk(u)} divider={i < masteries.length - 1} sx={[{ gap: 1.5, alignItems: 'center' }, doneRowSx(st.done)]}>
                <TickBox edge="start" size="small" color="success" checked={st.done} disabled={fromApi}
                  onChange={e => setManualValue(st.tickKey, e.target.checked ? u.levels : 0)} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography><Box component="span" sx={strikeSx(st.done)}>{u.name}</Box></Typography>
                  <Typography variant="body2" color="text.secondary">Mastery track · {u.levels} {u.levels === 1 ? 'level' : 'levels'}{st.have > 0 && !st.done ? ` · ${st.have} trained` : ''}</Typography>
                </Box>
                <SourceChip source={st.done ? (fromApi ? 'api' : 'manual') : ''} />
                <WikiButton name={u.name} />
              </ListItem>
            );
          })}
        </Section>
      )}
      {crafts.length > 0 && (
        <Section title="Crafting disciplines">
          {doneLast(crafts, u => craftState(ctx, u)).map(({ item: u, st }, i) => {
            return (
              <ListItem key={u.discipline} data-focus={fk(u)} divider={i < crafts.length - 1} sx={[{ gap: 1.5, alignItems: 'center' }, doneRowSx(st.done)]}>
                <TickBox edge="start" size="small" color="success" checked={st.done} disabled={st.source === 'api'}
                  onChange={e => setManualValue(st.tickKey, e.target.checked)} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography><Box component="span" sx={strikeSx(st.done)}>{u.discipline} {u.rating}</Box></Typography>
                  <Typography variant="body2" color="text.secondary">
                    {st.have == null ? u.why
                      : st.have ? `Best: ${st.have} on ${st.who}${u.why ? ` · ${u.why}` : ''}` : `No character has it yet${u.why ? ` · ${u.why}` : ''}`}
                  </Typography>
                </Box>
                <SourceChip source={st.source} />
              </ListItem>
            );
          })}
        </Section>
      )}
      {items.length > 0 && (
        <Section title={goal.itemsTitle || 'Food and utility'}>
          {items.map((u, i) => <ItemRow key={u.id} fk={fk(u)} u={u} goal={goal} ctx={ctx} setManualValue={setManualValue} divider={i < items.length - 1} />)}
        </Section>
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <Typography variant="overline" component="h3" color="text.secondary" sx={{ display: 'block', mt: 2.5, mb: 1, fontWeight: 700 }}>
        {title}
      </Typography>
      <Paper><List disablePadding>{children}</List></Paper>
    </>
  );
}

interface RowProps<U> { u: U; fk: string; goal: Goal; ctx: ProgressContext; setManualValue: SetManual; divider: boolean }

function SpecRow({ u, fk, goal, ctx, setManualValue, divider }: RowProps<SpecUnlock>) {
  const st = specState(ctx, goal, u);
  const detail = st.trainedOn.length
    ? `Trained on ${st.trainedOn.join(', ')}`
    : st.noApi ? 'Add the "builds" permission to your API key to check this automatically'
      : `Spend hero points on a ${u.profession} to train it`;
  return (
    <ListItem divider={divider} data-focus={fk} sx={[{ gap: 1.5, alignItems: 'center' }, doneRowSx(st.done)]}>
      <TickBox edge="start" size="small" color="success" checked={st.done} disabled={st.source === 'api'}
        onChange={e => st.tickKey && setManualValue(st.tickKey, e.target.checked)} />
      <Avatar src={u.icon} alt="" variant="rounded" sx={{ width: 32, height: 32, bgcolor: 'transparent' }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography>
          <Box component="span" sx={strikeSx(st.done)}>{u.name}</Box> <Typography component="span" variant="body2" color="text.secondary">· {u.profession}</Typography>
        </Typography>
        <Typography variant="body2" color="text.secondary">{detail}</Typography>
        {!!u.weapons?.length && (
          <Stack direction="row" sx={{ gap: 0.5, mt: 0.5, flexWrap: 'wrap' }}>
            {u.weapons.map(w => <Chip key={w} size="small" variant="outlined" label={`${WEAPON_LABEL[w] || w} proficiency`} />)}
          </Stack>
        )}
      </Box>
      <SourceChip source={st.source} />
      <WikiButton name={u.name} />
    </ListItem>
  );
}

function ItemRow({ u, fk, goal, ctx, setManualValue, divider }: RowProps<ItemUnlock>) {
  const st = itemState(ctx, goal, u);
  const recipe = u.recipe;
  return (
    <ListItem divider={divider} data-focus={fk} sx={[{ gap: 1.5, alignItems: 'center', flexWrap: { xs: 'wrap', sm: 'nowrap' } }, doneRowSx(st.done)]}>
      {u.icon && <Avatar src={u.icon} alt="" variant="rounded" sx={{ width: 32, height: 32, bgcolor: 'transparent' }} />}
      <Box sx={{ flex: '1 1 200px', minWidth: 0 }}>
        <Typography sx={st.done ? { color: 'text.secondary', textDecoration: 'line-through' } : null}>{u.name}</Typography>
        {u.effect && <Typography variant="body2" color="text.secondary">{u.effect}</Typography>}
        {recipe && (
          <Typography variant="caption" color="text.secondary">
            {recipe.disciplines.join(' / ')} {recipe.rating}
            {recipe.learned ? (st.learned == null ? ' · recipe sheet needed' : st.learned ? ' · recipe learned' : ' · recipe not learned yet') : ''}
          </Typography>
        )}
      </Box>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
        <Typography sx={{ fontVariantNumeric: 'tabular-nums' }} color={st.done ? 'success.main' : 'text.secondary'}>
          {st.have == null ? '—' : st.have.toLocaleString()} /
        </Typography>
        <TextField size="small" type="number" aria-label={`Target for ${u.name}`} value={st.need} sx={{ width: 84 }}
          slotProps={{ htmlInput: { min: 1 } }}
          onChange={e => setManualValue(st.needKey, Math.max(1, +e.target.value || 1))} />
      </Stack>
      <WikiButton name={u.name} />
    </ListItem>
  );
}
