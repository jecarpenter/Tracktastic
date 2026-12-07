// Progress rules. Each function takes `ctx` = { defs, account, manual }.
// A step counts as done when the API says so ('api') or the player ticked it ('manual').
// Manual ticks are keyed by achievement, so two goals sharing an achievement share its ticks.

import { wardrobeSummary } from './wardrobe';

export function bitState({ account, manual }, achId, idx) {
  const p = account?.progress?.[achId];
  if (p && (p.done || (p.bits || []).includes(idx))) return 'api';
  if (manual[`b:${achId}:${idx}`]) return 'manual';
  return '';
}

export function countState({ defs, account, manual }, achId) {
  const max = defs[achId]?.tiers?.at(-1)?.count || 1;
  const p = account?.progress?.[achId];
  const api = p ? (p.done ? max : Math.min(p.current || 0, max)) : 0;
  const mine = Math.min(+manual[`c:${achId}`] || 0, max);
  return { max, api, value: Math.max(api, mine) };
}

/** Bit indexes that count for this goal: all of them, or just the ones the goal picked (`goal.only`). */
export function wantedBits(def, only) {
  const all = (def?.bits || []).map((_, i) => i);
  return only ? all.filter(i => only.includes(i)) : all;
}

export function achProgress(ctx, achId, only) {
  const def = ctx.defs[achId];
  if (!def) return { cur: 0, max: 1 };
  if (!def.bits?.length) {
    const c = countState(ctx, achId);
    return { cur: c.value, max: c.max };
  }
  const bits = wantedBits(def, only);
  return { cur: bits.filter(i => bitState(ctx, achId, i)).length, max: bits.length || 1 };
}

/**
 * Where an unlock stands: { done, source, ... }.
 * spec → which characters have it trained; item → how many the account holds against the target.
 */
export function unlockState({ account, manual }, goal, u) {
  if (u.kind === 'mastery') {
    // Levels trained; ticks are kept per mastery so every goal holding it agrees
    const tickKey = `m:${u.id}`;
    const api = account?.masteries ? Math.min(account.masteries[u.id] || 0, u.levels) : 0;
    const have = Math.max(api, Math.min(+manual[tickKey] || 0, u.levels));
    return { done: have >= u.levels, source: have >= u.levels ? (api >= u.levels ? 'api' : 'manual') : '', have, need: u.levels, api, tickKey };
  }
  if (u.kind === 'craft') {
    // Highest rating any character has in the discipline; a tick stands in for the whole level
    const tickKey = `cr:${u.discipline}`;
    let best = null, who = '';
    (account?.characters || []).forEach(c => (c.crafting || []).forEach(d => {
      if (d.discipline === u.discipline && d.rating > (best || 0)) { best = d.rating; who = c.name; }
    }));
    if (account?.characters && best == null) best = 0;
    const api = best != null && best >= u.rating;
    const done = api || !!manual[tickKey];
    return { done, source: api ? 'api' : done ? 'manual' : '', have: best, need: u.rating, who, tickKey };
  }
  if (u.kind === 'spec') {
    const tickKey = `u:${goal.id}:spec:${u.training}`;
    const trainedOn = account?.specs?.[u.training] || [];
    if (trainedOn.length) return { done: true, source: 'api', trainedOn };
    return { done: !!manual[tickKey], source: manual[tickKey] ? 'manual' : '', trainedOn, tickKey, noApi: account && !account.specs };
  }
  const needKey = `n:${goal.id}:${u.id}`;
  const need = +manual[needKey] || u.need || 1;
  const have = account?.owned ? account.owned[u.id] || 0 : null;
  const learned = u.recipe?.learned && account?.recipes ? account.recipes.has(u.recipe.id) : null;
  return { done: have != null && have >= need, source: have != null && have >= need ? 'api' : '', have, need, needKey, learned };
}

export function stepState({ account, manual }, goal, step) {
  const [id, , , itemId] = step;
  if (manual[`s:${goal.id}:${id}`]) return 'manual';
  if (itemId && account?.owned?.[itemId]) return 'api';
  return '';
}

export function goalOwned({ account }, goal) {
  if (goal.mountType) return !!account?.mounts?.has(goal.mountType);
  // `itemIds` covers items that come in several versions, such as one per armor weight
  return [goal.itemId, ...(goal.itemIds || [])].some(id => id && (account?.armory?.has(id) || account?.owned?.[id]));
}

export function goalSummary(ctx, goal) {
  if (goal.wardrobe) {
    const w = wardrobeSummary(ctx, goal.wardrobe);
    const pct = w.total ? Math.min(100, Math.round((100 * w.have) / w.total)) : 0;
    return { done: 0, total: 0, unlocksDone: 0, unlocksTotal: 0, steps: 0, stepMax: 0, pct, wardrobe: w };
  }
  // Each achievement counts equally, so a 40-step collection doesn't drown out a 3-step one
  const ids = goal.sections.flatMap(s => s.achievements);
  let done = 0, frac = 0;
  ids.forEach(id => {
    const p = achProgress(ctx, id, goal.only?.[id]);
    frac += Math.min(p.cur / p.max, 1);
    if (p.cur >= p.max) done++;
  });
  // Unlocks count one each; a half-stocked consumable counts as half
  let unlocksDone = 0;
  (goal.unlocks || []).forEach(u => {
    const st = unlockState(ctx, goal, u);
    if (st.done) unlocksDone++;
    frac += st.done ? 1 : st.have != null ? Math.min(st.have / st.need, 1) : 0;
  });
  const parts = ids.length + (goal.unlocks?.length || 0);
  const steps = (goal.steps || []).filter(s => stepState(ctx, goal, s)).length;
  return {
    done, total: ids.length,
    unlocksDone, unlocksTotal: goal.unlocks?.length || 0,
    // Goals made only of steps (legendaries with no collections) go by their steps
    pct: parts ? Math.round((100 * frac) / parts) : goal.steps?.length ? Math.round((100 * steps) / goal.steps.length) : 0,
    steps, stepMax: goal.steps?.length || 0,
  };
}

export function materialHave({ account }, kind, id) {
  const pool = kind === 'currency' ? account?.wallet : account?.owned;
  return pool ? pool[id] || 0 : null;
}
