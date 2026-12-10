import { useState, type ReactNode } from 'react';
import { Avatar, Box, Button, Chip, Link, List, ListItem, Paper, Stack, Typography } from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import type { GearUnlock, Goal, Item, ProgressContext, UpgradeUnlock } from '@/domain/model';
import { gearState, gearTickKey, gearTitle, upgradeState, upgradeTickKey, upgradeTitle, type GearState } from '@/domain/gear';
import { coins } from '@/domain/inventory';
import type { CraftInfo } from '@/application/gameInfo';
import { ASCENDED_SOURCES } from '@/application/ascended';
import { chosenSource, pieceCost, shoppingList, sourceKey, type Cost } from '@/domain/ascended';
import { slotLabel } from '@/domain/characters';
import { CostChips, GroupSources, ShoppingList, SourceSelect, type CostLookup, type Pick } from './GearSources';
import { useServices } from '../../services';
import { useLoad } from '../../hooks/useLoad';
import { doneLast, doneRowSx, strikeSx, TickBox } from '../../shared/celebrate';
import { SourceChip } from '../../shared/common';
import type { SetManual } from '../../types';
import { RARITY } from '../inventory/verdicts';
import UnfoldLessIcon from '@mui/icons-material/UnfoldLess';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import RecipeCard, { DisciplineChip, useRecipe } from './RecipeCard';

const chipSx = { height: 22, fontSize: 12 };

/**
 * The gear a build wants, slot by slot, and the runes and sigils for it: what's worn, what's wrong
 * with it, and how to get the right piece, with the recipe when it's crafted.
 */
export default function GearList({ goal, ctx, setManualValue, fk }: {
  goal: Goal; ctx: ProgressContext; setManualValue: SetManual; fk: (u: GearUnlock | UpgradeUnlock) => string;
}) {
  const { loadItems, loadPrices, gameInfo } = useServices();
  const gear = (goal.unlocks || []).filter((u): u is GearUnlock => u.kind === 'gear');
  const states = new Map(gear.map(u => [u, gearState(ctx, goal, u)]));
  // Pieces still to get, and the recipe for each (null when nothing crafts it)
  const todo = gear.filter(u => u.rarity !== 'Legendary' && !states.get(u)!.done && !states.get(u)!.owned);
  const toCraft = [...new Set(todo.flatMap(u => (u.itemId ? [u.itemId] : [])))];
  const { data: recipes } = useLoad(toCraft.length
    ? () => Promise.all(toCraft.map(id => gameInfo.craftInfo(id).then(r => [id, r] as const))).then(Object.fromEntries) as Promise<Record<number, CraftInfo | null>>
    : null, [toCraft.join()]);
  const ascended = todo.filter(u => u.rarity === 'Ascended');
  const picks = new Map<GearUnlock, Pick>(ascended.map(u => [u, chosenSource(ctx, goal, u, ASCENDED_SOURCES, recipes && u.itemId ? !!recipes[u.itemId] : undefined)]));
  const setPick = (u: GearUnlock, p: Pick) => setManualValue(sourceKey(goal, u), p && p !== 'craft' ? p.n : 0);

  // What the picks cost: vendor prices, a recipe's ingredients, or an exotic from the Trading Post
  const costOf = (u: GearUnlock): Cost[] => {
    const p = picks.get(u);
    if (p && p !== 'craft') return pieceCost(p, u);
    const r = u.itemId ? recipes?.[u.itemId] : undefined;
    if (u.rarity === 'Exotic' || !r) return u.rarity === 'Exotic' && u.itemId ? [{ item: u.itemId, amount: 1 }] : [];
    return r.ingredients.map(x => (x.currency ? { currency: x.id, amount: x.count } : { item: x.id, amount: x.count }));
  };
  const costed = todo.map(u => ({ u, label: slotLabel(u.slot).toLowerCase(), cost: costOf(u) }));
  const lines = recipes ? shoppingList(ctx, costed) : [];
  // The same list for each piece on its own, for the shopping list's tabs
  const pieces = recipes ? costed.filter(p => p.cost.length).map(p => ({ label: p.label, lines: shoppingList(ctx, [p]) })) : [];
  const costItems = [...new Set([...lines.filter(l => l.kind === 'item').map(l => l.id),
    ...ascended.flatMap(u => ASCENDED_SOURCES.flatMap(s => pieceCost(s, u))).flatMap(c => ('item' in c ? [c.item] : []))])];
  const { data: costItemInfo } = useLoad(costItems.length ? () => loadItems(costItems) : null, [costItems.join()]);
  const { data: currencies } = useLoad(ascended.length || lines.length ? () => gameInfo.currencies() : null, [ascended.length > 0 || lines.length > 0]);
  const lookup: CostLookup = { items: costItemInfo, currencies };
  const upgrades = (goal.unlocks || []).filter((u): u is UpgradeUnlock => u.kind === 'upgrade');
  const ids = [...new Set([...gear.flatMap(u => [u.itemId, ...(u.upgrades || [])]), ...upgrades.map(u => u.itemId)].filter((x): x is number => !!x))];
  const { data: items } = useLoad(ids.length ? () => loadItems(ids) : null, [ids.join()]);
  const { data: prices } = useLoad(ids.length ? () => loadPrices(ids) : null, [ids.join()]);
  if (!gear.length && !upgrades.length) return null;
  const who = (gear[0] || upgrades[0]).character;

  return (
    <>
      {ascended.length > 0 && <Box sx={{ mt: 2.5 }}><GroupSources pieces={ascended} picks={picks} recipes={recipes} sources={ASCENDED_SOURCES} onPick={setPick} /></Box>}
      {gear.length > 0 && (
        <Group title={`Gear${who ? ` for ${who}` : ''}`}>
          {/* What's left first; finished pieces sink to the bottom */}
          {doneLast(gear, u => states.get(u)!).map(({ item: u, st }, i) => {
            return (
              <ListItem key={u.slot} data-focus={fk(u)} divider={i < gear.length - 1} sx={[{ gap: 1.5, alignItems: 'flex-start' }, doneRowSx(st.done)]}>
                <TickBox edge="start" size="small" color="success" sx={{ mt: -0.25 }} checked={st.done} disabled={st.source === 'api'}
                  title={st.source === 'api' ? `${who} is wearing it` : undefined}
                  onChange={e => setManualValue(gearTickKey(goal, u), e.target.checked)} />
                <GearRow u={u} st={st} items={items} ctx={ctx} price={u.itemId ? prices?.[u.itemId]?.sell : undefined}
                  upgradePrices={(u.upgrades || []).map(id => prices?.[id]?.sell)}
                  recipe={u.itemId ? (recipes ? recipes[u.itemId] ?? null : undefined) : null}
                  pick={picks.get(u)} onPick={p => setPick(u, p)} lookup={lookup} />
                <SourceChip source={st.source} />
              </ListItem>
            );
          })}
        </Group>
      )}
      {upgrades.length > 0 && (
        <Group title={`Runes and sigils${who ? ` for ${who}` : ''}`}>
          {doneLast(upgrades, u => upgradeState(ctx, goal, u)).map(({ item: u, st }, i) => {
            return (
              <ListItem key={u.itemId} data-focus={fk(u)} divider={i < upgrades.length - 1} sx={[{ gap: 1.5, alignItems: 'flex-start' }, doneRowSx(st.done)]}>
                <TickBox edge="start" size="small" color="success" sx={{ mt: -0.25 }} checked={st.done} disabled={st.source === 'api'}
                  title={st.source === 'api' ? `Slotted in all of ${who}'s gear` : undefined}
                  onChange={e => setManualValue(upgradeTickKey(goal, u), e.target.checked)} />
                <UpgradeRow u={u} done={st.done} have={st.have} spare={st.spare} item={items?.[u.itemId]} price={prices?.[u.itemId]?.sell} ctx={ctx} />
                <SourceChip source={st.source} />
              </ListItem>
            );
          })}
        </Group>
      )}
      {(lines.length > 0 || [...picks.values()].includes(null)) && (
        <>
          <Typography variant="overline" component="h3" color="text.secondary" sx={{ display: 'block', mt: 2.5, mb: 1, fontWeight: 700 }}>Trading Post shopping list</Typography>
          <ShoppingList all={lines} pieces={pieces} lookup={lookup} account={ctx.account}
            unpicked={[...picks.values()].filter(p => p === null).length} />
        </>
      )}
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <Typography variant="overline" component="h3" color="text.secondary" sx={{ display: 'block', mt: 2.5, mb: 1, fontWeight: 700 }}>{title}</Typography>
      <Paper><List disablePadding>{children}</List></Paper>
    </>
  );
}

/** The recipe that makes an item: undefined while it's looked up, null when nothing crafts it. */

/** The recipe chip and a button that opens the full recipe beneath the row. */
function CraftLine({ recipe, ctx, times, children }: {
  recipe?: CraftInfo | null; ctx: ProgressContext; times?: number; children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  return (
    <>
      <Stack direction="row" sx={{ gap: 1.25, alignItems: 'center', flexWrap: 'wrap', mt: 1 }}>
        {children}
        {recipe && (
          <Button size="small" onClick={() => { setOpen(!open); if (open) setAll(false); }} endIcon={open ? <ExpandLessIcon /> : <ExpandMoreIcon />} sx={{ py: 0, minHeight: 0 }}>
            {open ? 'Hide recipe' : 'Recipe'}
          </Button>
        )}
        {/* Opens the recipe with every crafted ingredient beneath it opened too, in one press */}
        {recipe && (
          <Button size="small" onClick={() => { setAll(!(open && all)); setOpen(true); }} startIcon={open && all ? <UnfoldLessIcon /> : <UnfoldMoreIcon />}
            sx={{ py: 0, minHeight: 0 }}>
            {open && all ? 'Collapse all' : 'Expand all'}
          </Button>
        )}
      </Stack>
      {recipe && open && <RecipeCard recipe={recipe} account={ctx.account} times={times} expandAll={all} />}
    </>
  );
}

function GearRow({ u, st, items, ctx, price, upgradePrices, recipe, pick, onPick, lookup }: {
  u: GearUnlock; st: GearState; items?: Record<number, Item> | null; ctx: ProgressContext; price?: number; upgradePrices: (number | undefined)[];
  recipe?: CraftInfo | null; pick?: Pick; onPick: (p: Pick) => void; lookup: CostLookup;
}) {
  const vendor = pick && pick !== 'craft' ? pick : null;
  const needed = !st.done && !st.owned && u.rarity !== 'Legendary';
  const item = u.itemId ? items?.[u.itemId] : undefined;
  const status = st.done ? null
    : st.owned ? { text: 'You have one in storage or the Legendary Armory: equip it', color: 'info.main' }
      : st.unknown ? { text: `Connect an API key with the "builds" permission to check what ${u.character || 'the character'} wears`, color: 'text.secondary' }
        : st.reason ? { text: st.reason, color: st.reason === 'Nothing equipped' ? 'text.secondary' : 'warning.main' }
          : null;
  // A legendary is a goal of its own: its name and icon open it
  const goalHref = u.rarity === 'Legendary' && u.goalId ? `#/${u.goalId}` : undefined;
  const icon = item?.icon && <Avatar src={item.icon} alt="" variant="rounded" sx={{ width: 28, height: 28, mt: 0.25, border: 1.5, borderColor: RARITY[item.rarity] }} />;
  return (
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1 }}>
        {icon && (goalHref ? <Link href={goalHref} aria-hidden tabIndex={-1} sx={{ display: 'flex' }}>{icon}</Link> : icon)}
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography sx={{ fontWeight: 600, lineHeight: 1.3 }}>
            {goalHref ? (
              <Link href={goalHref} color="inherit" underline="hover" title="Open its legendary goal" sx={{ display: 'inline-flex', alignItems: 'center' }}>
                <Box component="span" sx={strikeSx(st.done)}>{gearTitle(u)}</Box>
                <ChevronRightIcon fontSize="small" sx={{ color: 'text.secondary' }} />
              </Link>
            ) : <Box component="span" sx={strikeSx(st.done)}>{gearTitle(u)}</Box>}
          </Typography>
          {item && u.rarity !== 'Legendary' && <Typography variant="caption" sx={{ color: RARITY[item.rarity], display: 'block' }}>{item.name}</Typography>}
          {status && <Typography variant="body2" sx={{ color: status.color, mt: 0.5 }}>{status.text}</Typography>}
          {needed && u.rarity === 'Ascended' && vendor && (
            <Box sx={{ mt: 0.75 }}>
              <CostChips cost={pieceCost(vendor, u)} lookup={lookup} />
              <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.25 }}>
                {vendor.vendor} · {vendor.where}{vendor.note ? ` · ${vendor.note}` : ''}
              </Typography>
            </Box>
          )}
        </Box>
        {/* What it takes, on the right: the discipline when crafted, and where to get it */}
        {needed && (
          <Stack sx={{ alignItems: 'flex-end', gap: 1, flex: 'none' }}>
            {recipe && !vendor && <DisciplineChip recipe={recipe} account={ctx.account} plain />}
            {u.rarity === 'Ascended' && <SourceSelect u={u} pick={pick ?? null} recipe={recipe} sources={ASCENDED_SOURCES} onPick={onPick} />}
          </Stack>
        )}
      </Stack>
      {!st.done && !st.owned && (
        u.rarity === 'Legendary' ? (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {u.goalId ? 'Work on it in its legendary goal, then equip it from the Legendary Armory' : 'Make it, then equip it from the Legendary Armory'}
          </Typography>
        ) : u.rarity === 'Ascended' ? (
          !vendor && recipe ? <CraftLine recipe={recipe} ctx={ctx} /> : null
        ) : (
          <CraftLine recipe={recipe} ctx={ctx}>
            {price != null && <Chip size="small" variant="outlined" label={`Trading Post ${coins(price)}`} sx={chipSx} />}
          </CraftLine>
        )
      )}
      {/* Older goals listed runes and sigils on each piece; newer ones keep them in the Runes and sigils list */}
      {!!u.upgradeNames?.length && (
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.5 }}>
          {u.upgradeNames.map((n, i) => {
            const missing = st.needsUpgrades.includes(u.upgrades![i]);
            const p = upgradePrices[i];
            return `${n}${missing && p ? ` (about ${coins(p)})` : ''}${missing ? ' still needed' : ''}`;
          }).join(' · ')}
        </Typography>
      )}
    </Box>
  );
}

function UpgradeRow({ u, done, have, spare, item, price, ctx }: {
  u: UpgradeUnlock; done: boolean; have: number | null; spare: number; item?: Item; price?: number; ctx: ProgressContext;
}) {
  const recipe = useRecipe(u.itemId, done);
  // What's left to get: the slots still empty, less any spares already in storage
  const toGet = Math.max(u.slots.length - (have || 0) - spare, 0);
  const where = u.upgradeType === 'Rune' ? 'armor piece' : 'weapon';
  return (
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
        {item?.icon && <Avatar src={item.icon} alt="" variant="rounded" sx={{ width: 28, height: 28, border: 1.5, borderColor: RARITY[item.rarity] }} />}
        <Typography sx={{ fontWeight: 600, flex: 1, minWidth: 0 }}><Box component="span" sx={strikeSx(done)}>{upgradeTitle(u)}</Box></Typography>
        {recipe && toGet > 0 && <DisciplineChip recipe={recipe} account={ctx.account} />}
      </Stack>
      {!done && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {have != null ? `Slotted in ${have} of ${u.slots.length} ${where}${u.slots.length === 1 ? '' : 's'}` : `One for each ${where}`}
          {spare > 0 ? ` · ${spare} in storage` : ''}
          {toGet === 0 && have != null && have < u.slots.length ? ': slot them in' : ''}
        </Typography>
      )}
      {!done && toGet > 0 && (
        <CraftLine recipe={recipe} ctx={ctx} times={toGet}>
          {price != null && <Chip size="small" variant="outlined" label={`Trading Post ${coins(price * toGet)}${toGet > 1 ? ` for ${toGet}` : ''}`} sx={chipSx} />}
          {recipe === null && price == null && <Typography variant="body2" color="text.secondary">Not crafted or traded: check the wiki for where it drops</Typography>}
        </CraftLine>
      )}
    </Box>
  );
}
