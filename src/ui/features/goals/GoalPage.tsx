import { useMemo, useRef, useState } from 'react';
import {
  Alert, Box, Button, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Skeleton, Stack, Tab, Tabs, TextField, Tooltip, Typography,
} from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import EditIcon from '@mui/icons-material/EditOutlined';
import PauseIcon from '@mui/icons-material/PauseCircleOutlined';
import ReplayIcon from '@mui/icons-material/Replay';
import TrophyIcon from '@mui/icons-material/EmojiEventsOutlined';
import ClockIcon from '@mui/icons-material/ScheduleOutlined';
import type { BitNames, Goal, ProgressContext, TimeGate } from '@/domain/model';
import { howLong } from '@/domain/resets';
import { bitState, goalOwned, goalSummary } from '@/domain/progress';
import { goalPlan, stepTarget, type PlanItem, type StepTarget } from '@/domain/plan';
import type { Step } from '@/domain/model';
import { recipeIds } from '@/domain/recipes';
import { isGearGoal } from '@/domain/builds';
import { focusSx, useFocusHighlight, type FocusRequest } from '../../shared/focusHighlight';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { Burst, Confetti, useCelebrate } from '../../shared/celebrate';
import { OwnedChip, Progress, SectionTitle } from '../../shared/common';
import WardrobeList from '../wardrobe/WardrobeList';
import type { SetManual } from '../../types';
import AchievementCard from './AchievementCard';
import BuildPanel from './BuildPanel';
import CompleteButton from './CompleteButton';
import CraftingSteps from './CraftingSteps';
import GoalPlanView from './GoalPlanView';
import MasteryList from './MasteryList';
import MaterialsTable from './MaterialsTable';
import RecipePlanner, { goalRecipeItem } from './RecipePlanner';
import UnlockList from './UnlockList';

type View = 'plan' | 'wardrobe' | 'build' | 'achievements' | 'unlocks' | 'crafting' | 'materials' | 'recipe';

interface Props {
  goal: Goal;
  ctx: ProgressContext;
  bitNames: BitNames;
  setManualValue: SetManual;
  onRemove?: (goal: Goal) => void;
  onPause?: (goal: Goal) => void;
  /** Picks the plan step to work on next (undefined goes back to the suggestion). */
  onFocus?: (goal: Goal, key: string | undefined) => void;
  /** Marks a finished goal complete; without it there's no Complete button. */
  onComplete?: (goal: Goal) => void;
  /** Puts a completed goal back among the tracked ones. */
  onReopen?: (goal: Goal) => void;
  /** Shown inside another page (Home), which already shows the goal's name, progress and options. */
  embedded?: boolean;
  /** Opens the editor for a build goal you made; without it there's no Edit build button. */
  onEditBuild?: (goal: Goal) => void;
  /** Renames a goal you made; without it the name can't be changed. */
  onRename?: (goal: Goal, name: string) => void;
}

export default function GoalPage({ goal, ctx, bitNames, setManualValue, onRemove, onPause, onComplete, onReopen, embedded, onEditBuild, onRename, onFocus }: Props) {
  // The name being typed while renaming, or null
  const [draft, setDraft] = useState<string | null>(null);
  const saveName = () => { if (draft != null && draft.trim() && draft.trim() !== goal.name) onRename?.(goal, draft); setDraft(null); };
  const hasGear = isGearGoal(goal);
  const [view, setView] = useState<View>(goal.build && !hasGear ? 'build' : 'plan');
  const [menuEl, setMenuEl] = useState<HTMLElement | null>(null);
  const s = goalSummary(ctx, goal);
  // The recipe data is a separate download, fetched only for goals that make an item
  const { loadRecipeBook } = useServices();
  const recipeItem = goalRecipeItem(goal);
  const { data: book } = useLoad(recipeItem ? () => loadRecipeBook() : null, [recipeItem]);
  const hasRecipe = !!(recipeItem && book?.recipes[recipeItem]);
  // Keyed by goal so switching goals never reads as finishing one
  const finished = useCelebrate(s.pct >= 100, goal.id);
  // The plan only earns a tab when there's an order to follow
  const plan = useMemo(() => goalPlan(ctx, goal), [ctx, goal]);
  // A build lists what it asks for (its relic) first, then how to earn it
  const achievementSections = hasGear ? [...goal.sections.filter(x => !x.auto), ...goal.sections.filter(x => x.auto)] : goal.sections;
  const showPlan = !!plan && (plan.total >= 2 || plan.phases.some(p => p.id === 'early'));
  const views = ([
    showPlan && ['plan', 'Plan'],
    goal.wardrobe && ['wardrobe', 'Collection'],
    goal.build && ['build', 'Build'],
    s.total > 0 && ['achievements', goal.only && !goal.build ? `Relics (${relicCount(ctx, goal)})` : `Achievements (${s.done}/${s.total})`],
    s.unlocksTotal > 0 && ['unlocks', `${goal.kind === 'Masteries' ? 'Masteries' : hasGear ? 'Gear & unlocks' : goal.unlocks?.some(u => u.kind === 'upgrade') ? 'Runes & sigils' : 'Unlocks'} (${s.unlocksDone}/${s.unlocksTotal})`],
    goal.steps && ['crafting', `${goal.materials ? 'Components' : 'Steps'} (${s.steps}/${s.stepMax})`],
    // The shopping list follows the recipe choices, so it replaces the hand-made materials list when there is one
    hasRecipe ? ['recipe', 'Recipe & shopping list'] : goal.materials && ['materials', 'Materials'],
  ] as const).filter((v): v is [View, string] => !!v);
  const current = views.some(([v]) => v === view) ? view : views[0]?.[0];
  // A component links to the achievement that rewards it, or to its place in the recipe tree
  const root = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  useFocusHighlight(root, focus);
  // Most steps name their item rather than give its id: look the name up among the items this recipe uses
  const recipeNames = useMemo(() => new Map(hasRecipe && book && recipeItem
    ? recipeIds(book, recipeItem).filter(id => book.items[id]).map(id => [book.items[id], id] as const) : []), [hasRecipe, book, recipeItem]);
  const targetOf = (step: Step): StepTarget | null => {
    const t = stepTarget(ctx, goal, step);
    if (t?.kind === 'achievement') return t;
    if (!hasRecipe || !recipeItem) return null;
    const id = t?.id ?? recipeNames.get(step[1]) ?? (/^Forge /.test(step[1]) ? recipeItem : undefined);
    return id ? { kind: 'item', id } : null;
  };
  const goTo = (t: StepTarget) => {
    setView(t.kind === 'achievement' ? 'achievements' : 'recipe');
    setFocus({ key: `${t.kind === 'achievement' ? 'a' : 'i'}:${t.id}`, n: Date.now() });
  };
  // A plan step opens its tab at the step itself: plan keys match the rows' data-focus marks
  const showItem = (item: PlanItem) => {
    if (!item.view) return;
    setView(item.view === 'recipe' && !hasRecipe ? 'materials' : item.view);
    setFocus(item.view === 'recipe' ? null : { key: item.key, n: Date.now() });
  };

  return (
    <Box ref={root} sx={focusSx}>
      {!embedded && (<>
      <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {draft != null ? (
            <TextField value={draft} onChange={e => setDraft(e.target.value)} autoFocus fullWidth size="small" variant="standard"
              onBlur={saveName} onKeyDown={e => { if (e.key === 'Enter') saveName(); if (e.key === 'Escape') setDraft(null); }}
              placeholder={goal.name} helperText="Enter to save, Esc to cancel"
              slotProps={{ htmlInput: { 'aria-label': 'Goal name', maxLength: 80 }, input: { sx: { fontSize: 24, fontWeight: 700 } } }} />
          ) : (
            <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>
              {goal.name}{goalOwned(ctx, goal) && <OwnedChip />}
            </Typography>
          )}
          {goal.subtitle && <Typography color="text.secondary">{goal.subtitle}</Typography>}
        </Box>
        {/* A build opens its editor (name included); other goals you made rename in place */}
        {(onEditBuild || onRename) && draft == null && (
          <Tooltip title={onEditBuild ? 'Edit build' : 'Rename'}>
            <IconButton aria-label={onEditBuild ? 'Edit build' : 'Rename goal'} onClick={() => (onEditBuild ? onEditBuild(goal) : setDraft(goal.name))}>
              <EditIcon />
            </IconButton>
          </Tooltip>
        )}
        <IconButton aria-label="Goal options" onClick={e => setMenuEl(e.currentTarget)}><MoreVertIcon /></IconButton>
        <Menu anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)}>
          {goal.completedAt ? (
            <MenuItem onClick={() => { setMenuEl(null); onReopen?.(goal); }}>
              <ListItemIcon><ReplayIcon fontSize="small" /></ListItemIcon>
              <ListItemText secondary="Moves it back to your tracked goals">Track again</ListItemText>
            </MenuItem>
          ) : (
            <MenuItem onClick={() => { setMenuEl(null); onPause?.(goal); }}>
              <ListItemIcon><PauseIcon fontSize="small" /></ListItemIcon>
              <ListItemText secondary="Keeps it in your goals">Pause tracking</ListItemText>
            </MenuItem>
          )}
          {onRename && (
            <MenuItem onClick={() => { setMenuEl(null); setDraft(goal.name); }}>
              <ListItemIcon><EditIcon fontSize="small" /></ListItemIcon>
              <ListItemText secondary="Call it what you're going for">Rename</ListItemText>
            </MenuItem>
          )}
          <MenuItem onClick={() => { setMenuEl(null); onRemove?.(goal); }}>
            <ListItemIcon><DeleteIcon fontSize="small" /></ListItemIcon>
            <ListItemText>Remove from my goals</ListItemText>
          </MenuItem>
        </Menu>
      </Stack>

      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, mt: 1.5 }}>
        <Box sx={{ flex: 1 }}><Progress value={s.pct} max={100} /></Box>
        <Typography variant="body2" color={s.pct >= 100 ? 'success.main' : 'text.secondary'}
          sx={{ position: 'relative', fontVariantNumeric: 'tabular-nums', fontWeight: s.pct >= 100 ? 700 : 400 }}>
          {s.pct}%
          {finished > 0 && <Burst key={finished} size={2} />}
        </Typography>
      </Stack>
      {finished > 0 && <Confetti key={finished} />}
      {goal.completedAt ? (
        <Alert severity="success" icon={<TrophyIcon />} sx={{ mt: 2 }}
          action={onReopen && <Button color="inherit" size="small" onClick={() => onReopen(goal)}>Track again</Button>}>
          Completed on {new Date(goal.completedAt).toLocaleDateString(undefined, { dateStyle: 'long' })}.
        </Alert>
      ) : s.pct >= 100 && onComplete && (
        <CompleteButton goalName={goal.name} onComplete={() => onComplete(goal)} />
      )}
      </>)}

      {s.owned && (
        <Alert severity="success" sx={{ mt: 2 }}>
          {goal.mountType ? 'Your account already has this mount' : 'Your account already has this'}, so the collections and
          steps below count as done{s.pct < 100 ? '. What\'s left is under Unlocks.' : '.'}
        </Alert>
      )}
      {goal.note && <Alert severity="info" icon={false} sx={{ mt: 2 }}>{goal.note}</Alert>}
      {!!goal.timeGates?.length && !goal.completedAt && s.pct < 100 && <TimeGates gates={goal.timeGates} />}

      {views.length > 1 && (
        <Tabs value={current} onChange={(_, v: View) => { setView(v); setFocus(null); }} variant="scrollable" sx={{ mt: embedded ? 0 : 2, borderBottom: 1, borderColor: 'divider' }}>
          {views.map(([v, label]) => <Tab key={v} value={v} label={label} />)}
        </Tabs>
      )}

      {current === 'achievements' && achievementSections.map(sec => (
        <Box key={sec.title}>
          <SectionTitle>{sec.auto && hasGear ? 'How to get it' : sec.title}</SectionTitle>
          {s.owned && sec === goal.sections[0] && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: -0.5, mb: 1.5 }}>
              You don't need these any more. They show how far your account got on this route, in case you want them for
              their own rewards.
            </Typography>
          )}
          {sec.auto && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: -0.5, mb: 1.5 }}>
              {hasGear ? "Finish these to earn what's above. Your progress updates from your account as you go." : <>This goal depends on these achievements even though its own collections don't list them. Each card
              says what needs it. A few reward items can also be bought another way; the collection step's own note
              says so when that's the case.</>}
            </Typography>
          )}
          {sec.achievements.map(id => (ctx.defs[id] || ctx.defsLoaded
            ? <AchievementCard key={id} id={id} ctx={ctx} bitNames={bitNames} setManualValue={setManualValue} only={goal.only?.[id]} reasons={sec.reasons?.[id]} />
            : <Skeleton key={id} variant="rounded" height={72} sx={{ mb: 1 }} />))}
        </Box>
      ))}

      {current === 'plan' && <GoalPlanView goal={goal} ctx={ctx} bitNames={bitNames} onShow={showItem}
        onFocus={onFocus && (key => onFocus(goal, key))} />}
      {current === 'wardrobe' && <WardrobeList goal={goal} ctx={ctx} setManualValue={setManualValue} />}
      {current === 'build' && <BuildPanel goal={goal} ctx={ctx} bitNames={bitNames} onEdit={onEditBuild && (() => onEditBuild(goal))} />}
      {current === 'unlocks' && (goal.kind === 'Masteries'
        ? <MasteryList goal={goal} ctx={ctx} setManualValue={setManualValue} />
        : <UnlockList goal={goal} ctx={ctx} setManualValue={setManualValue} />)}
      {current === 'crafting' && <CraftingSteps goal={goal} ctx={ctx} setManualValue={setManualValue} targetOf={targetOf} onGo={goTo} />}
      {current === 'recipe' && <RecipePlanner goals={[goal]} ctx={ctx} focusItem={focus?.key.startsWith('i:') ? focus : undefined} />}
      {current === 'materials' && <Box sx={{ mt: 2 }}><MaterialsTable goals={[goal]} ctx={ctx} /></Box>}
    </Box>
  );
}

/** Waits the API can't see, from the wiki, with the least time they add up to. */
function TimeGates({ gates }: { gates: TimeGate[] }) {
  // Waits mostly run side by side, so the longest one is the least time overall
  const least = Math.max(0, ...gates.map(g => g.days || 0));
  return (
    <Alert severity="warning" icon={<ClockIcon />} sx={{ mt: 2 }}>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>
        Time gates{least > 0 && `: at least ${howLong(least)}`}
      </Typography>
      <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
        {gates.map(g => <Typography component="li" variant="body2" key={g.text}>{g.text}</Typography>)}
      </Box>
    </Alert>
  );
}

function relicCount(ctx: ProgressContext, goal: Goal) {
  const picks = Object.entries(goal.only || {}).flatMap(([ach, bits]) => bits.map(b => bitState(ctx, +ach, b)));
  return `${picks.filter(Boolean).length}/${picks.length}`;
}
