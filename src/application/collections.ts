import type { WardrobeType } from '@/domain/model';
import type { WardrobeEntry } from './catalogs';
import type { Gw2Api, Wiki, WikiAcquisition } from './ports';

/**
 * Wiki page names that may hold a collection entry, best guess first. The wiki names some pages
 * after the item and some after the skin, and a bare name can land on an unrelated page
 * ("Shrine Guardian" is an outfit too), so the specific forms come first. Titles are explained by
 * their achievements instead.
 */
export function wikiPages(type: WardrobeType, entry: WardrobeEntry): string[] {
  const n = entry.name;
  switch (type) {
    case 'titles': return [];
    case 'dyes': return [`${n} Dye`, n];
    case 'skiffs': return [`${n} Skin`, `${n} Skiff Skin`, n];
    case 'jadebots': return [`${n} Jade Bot Skin`, n];
    case 'gliders': return [n, `${n} Glider`];
    // A mount's default skin shares the mount's name; the mount's own page is about something else
    case 'mountSkins': return entry.tag === n ? [`${n} (mount skin)`] : [n, `${n} (mount skin)`];
    case 'skins': return [n, `${n} (skin)`];
    default: return [n];
  }
}

/** How the wiki says to get an entry, or null when it has no page for it. */
export function wikiAcquisition(wiki: Wiki, type: WardrobeType, entry: WardrobeEntry): Promise<WikiAcquisition | null> {
  const pages = wikiPages(type, entry);
  return pages.length ? wiki.acquisition(pages) : Promise.resolve(null);
}

export interface SourceAchievement { id: number; name: string; requirement: string }

/** The achievements that award an entry (titles), with what each asks for. */
export async function sourceAchievements(api: Gw2Api, entry: WardrobeEntry): Promise<SourceAchievement[]> {
  if (!entry.achievements?.length) return [];
  const list = await api.getMany<{ id: number; name: string; requirement?: string; description?: string }>('/achievements', entry.achievements);
  return list.map(a => ({ id: a.id, name: a.name, requirement: (a.requirement || a.description || '').replace(/<[^>]+>/g, '').trim() }));
}
