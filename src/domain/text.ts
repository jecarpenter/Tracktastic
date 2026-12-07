/** Drops markup the API puts in descriptions and collapses whitespace. */
export const stripTags = (s?: string) => (s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

export const wikiUrl = (name: string) => 'https://wiki.guildwars2.com/index.php?search=' + encodeURIComponent(name);
