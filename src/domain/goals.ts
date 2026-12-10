import type { Goal, TrackedEntry } from './model';

// The player's goals are stored as { id, type: 'featured' } for hand-made goals, or the whole
// definition for goals the player built: { id, type: 'custom', name, subtitle, sections }.
// Either can carry `paused: true` to keep the goal without actively tracking it, or `completedAt`
// once the player has marked it complete.

/** New visitors start with nothing tracked and land on the home page. */
export const DEFAULT_TRACKED: TrackedEntry[] = [];

/** The full goal for a stored entry, or null if a featured goal no longer exists. */
export function resolveGoal(entry: TrackedEntry, featured: ReadonlyMap<string, Goal>): Goal | null {
  if (entry.type === 'featured') {
    const g = featured.get(entry.id);
    return g ? { ...g, type: 'featured', paused: !!entry.paused, ...(entry.completedAt && { completedAt: entry.completedAt }), ...(entry.focus && { focus: entry.focus }) } : null;
  }
  return entry;
}

/** Goals the player is working on: not paused and not yet marked complete. */
export const isActive = (g: Goal) => !g.paused && !g.completedAt;

export const goalAchievementIds =(goal: Goal) => goal.sections.flatMap(s => s.achievements);

// Categories in display order. Featured goals carry their own `kind`; build kits are 'Build',
// and achievement goals the player made have none.
const CATEGORY_ORDER = ['Legendary weapons', 'Legendary trinkets', 'Legendary backs', 'Legendary armor', 'Mounts', 'Masteries', 'Ascended gear', 'Cosmetics', 'Exploration', 'Fishing', 'Builds', 'My collections'];
export const goalCategory = (g: Goal) => (g.kind === 'Build' ? 'Builds' : g.kind || 'My collections');

/** [[category, goals[]], ...] in a fixed order, keeping the player's order within each category. */
export function groupGoals<G extends Goal>(goals: G[]): [string, G[]][] {
  const groups = new Map<string, G[]>();
  goals.forEach(g => {
    const c = goalCategory(g);
    if (!groups.has(c)) groups.set(c, []);
    groups.get(c)!.push(g);
  });
  const rank = (c: string) => (CATEGORY_ORDER.includes(c) ? CATEGORY_ORDER.indexOf(c) : CATEGORY_ORDER.length - 1);
  return [...groups].sort((a, b) => rank(a[0]) - rank(b[0]));
}

export const newGoalId = () => 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** A goal from achievements the player picked, grouped by the category each came from. */
export function newCustomGoal(
  name: string,
  achievements: { id: number; category?: number }[],
  categoryName: (a: { id: number; category?: number }) => string | undefined,
): Goal & { type: 'custom' } {
  const sections: Goal['sections'] = [];
  achievements.forEach(a => {
    const title = categoryName(a) || 'Achievements';
    let section = sections.find(s => s.title === title);
    if (!section) sections.push(section = { title, achievements: [] });
    section.achievements.push(a.id);
  });
  return {
    id: newGoalId(),
    type: 'custom',
    name: name.trim() || 'My goal',
    subtitle: plural(achievements.length, 'achievement'),
    sections,
  };
}
