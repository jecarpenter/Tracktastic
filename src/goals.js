import { FEATURED_GOALS } from './data';

// The player's goals are stored as { id, type: 'featured' } for hand-made goals, or the whole
// definition for goals the player built: { id, type: 'custom', name, subtitle, sections }.
// Either can carry `paused: true` to keep the goal without actively tracking it.

export const DEFAULT_TRACKED = [{ id: 'aurora', type: 'featured' }, { id: 'vision', type: 'featured' }];

const featuredById = Object.fromEntries(FEATURED_GOALS.map(g => [g.id, g]));

export function resolveGoal(entry) {
  return entry.type === 'featured'
    ? featuredById[entry.id] && { ...featuredById[entry.id], type: 'featured', paused: !!entry.paused }
    : entry;
}

export const goalAchievementIds = goal => goal.sections.flatMap(s => s.achievements);

// Categories in display order. Featured goals carry their own `kind`; build kits are 'Build',
// and achievement goals the player made have none.
const CATEGORY_ORDER = ['Legendary weapons', 'Legendary trinkets', 'Legendary backs', 'Legendary armor', 'Mounts', 'Masteries', 'Ascended gear', 'Cosmetics', 'Exploration', 'Fishing', 'Builds', 'My collections'];
export const goalCategory = g => (g.kind === 'Build' ? 'Builds' : g.kind || 'My collections');

/** [[category, goals[]], ...] in a fixed order, keeping the player's order within each category. */
export function groupGoals(goals) {
  const groups = new Map();
  goals.forEach(g => {
    const c = goalCategory(g);
    if (!groups.has(c)) groups.set(c, []);
    groups.get(c).push(g);
  });
  const rank = c => (CATEGORY_ORDER.includes(c) ? CATEGORY_ORDER.indexOf(c) : CATEGORY_ORDER.length - 1);
  return [...groups].sort((a, b) => rank(a[0]) - rank(b[0]));
}

export function newCustomGoal(name, achievements, categoryName) {
  // Keep the player's picks grouped by the category each achievement came from
  const sections = [];
  achievements.forEach(a => {
    const title = categoryName(a) || 'Achievements';
    let section = sections.find(s => s.title === title);
    if (!section) sections.push(section = { title, achievements: [] });
    section.achievements.push(a.id);
  });
  return {
    id: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    type: 'custom',
    name: name.trim() || 'My goal',
    subtitle: `${achievements.length} achievement${achievements.length === 1 ? '' : 's'}`,
    sections,
  };
}
