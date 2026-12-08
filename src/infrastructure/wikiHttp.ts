import type { Wiki, WikiAcquisition, WikiBlock } from '@/application/ports';

// The GW2 wiki's MediaWiki API, which answers browsers from any site (origin=*). Only page names
// are sent. Sections come back as HTML, which is reduced to plain text blocks here and never
// rendered as markup.

const API = 'https://wiki.guildwars2.com/api.php';
const ACQUISITION = /^(acquisition|obtained (from|by)|how to (obtain|acquire)|sources?)$/i;
const COIN: Record<string, string> = { gold: 'g', silver: 's', copper: 'c' };

async function call<T>(params: Record<string, string>): Promise<T> {
  const query = new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', redirects: '1', ...params });
  const res = await fetch(`${API}?${query}`);
  if (!res.ok) throw new Error(`The wiki returned ${res.status}`);
  return res.json();
}

const clean = (s: string | null | undefined) => (s || '').replace(/\s+/g, ' ').trim();

/** Turns icons into words where they carry meaning (a cost's currency) and drops them where the name is already written. */
function replaceIcons(root: Element) {
  root.querySelectorAll('img').forEach(img => {
    const alt = clean(img.getAttribute('alt')).split(/[/#]/)[0].replace(/\.(png|jpg)$/i, '');
    const coin = /^(gold|silver|copper) coin$/i.exec(alt);
    const holder = img.closest('td, li, p') || img.parentElement;
    const icon = img.closest('a, span[typeof]') || img;
    if (coin) icon.replaceWith(COIN[coin[1].toLowerCase()]);
    else if (!alt || clean(holder?.textContent).includes(alt)) icon.remove();
    else icon.replaceWith(` ${alt}`);
  });
}

function table(el: HTMLTableElement): WikiBlock | null {
  const trs = [...el.querySelectorAll('tr')];
  const headRow = trs[0] && [...trs[0].children].every(c => c.tagName === 'TH') ? trs.shift() : undefined;
  let head = headRow ? [...headRow.children].map(c => clean(c.textContent)) : [];
  let rows = trs.map(tr => ({ cells: [...tr.children].map(c => clean(c.textContent)), inactive: tr.classList.contains('gray') || undefined }))
    .filter(r => r.cells.some(Boolean));
  if (!rows.length) return null;
  // Drop columns that are empty in every row, such as the area of a vendor that's no longer around
  const width = Math.max(head.length, ...rows.map(r => r.cells.length));
  const keep = Array.from({ length: width }, (_, i) => rows.some(r => r.cells[i]));
  head = head.filter((_, i) => keep[i]);
  rows = rows.slice(0, 20).map(r => ({ ...r, cells: r.cells.filter((_, i) => keep[i]) }));
  return { kind: 'table', head, rows };
}

function walk(nodes: Iterable<Element>, out: WikiBlock[]) {
  for (const child of nodes) {
    const tag = child.tagName.toLowerCase();
    if (/^h[2-6]$/.test(tag)) {
      const text = clean(child.textContent);
      if (text && !ACQUISITION.test(text)) out.push({ kind: 'heading', text });
    } else if (tag === 'p') {
      const text = clean(child.textContent);
      if (text) out.push({ kind: 'text', text });
    } else if (tag === 'ul' || tag === 'ol' || tag === 'dl') {
      for (const li of child.children) {
        const own = li.cloneNode(true) as Element;
        own.querySelectorAll('ul, ol, dl').forEach(n => n.remove());
        const text = clean(own.textContent);
        if (text) out.push({ kind: 'item', text });
        walk(li.querySelectorAll(':scope > ul, :scope > ol'), out);
      }
    } else if (tag === 'table') {
      const t = table(child as HTMLTableElement);
      if (t) out.push(t);
    } else {
      walk(child.children, out);
    }
  }
}

export function htmlToBlocks(html: string): WikiBlock[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('.mw-editsection, .navbox, style, script, sup.reference, .noprint, .gallery').forEach(n => n.remove());
  replaceIcons(doc.body);
  const out: WikiBlock[] = [];
  walk(doc.body.children, out);
  return out;
}

interface Sections { parse?: { title: string; sections: { index: string; line: string }[] } }
interface Query {
  query?: {
    normalized?: { from: string; to: string }[];
    redirects?: { from: string; to: string }[];
    pages?: { title: string; missing?: boolean }[];
  };
}

/** The first of the names that is a page on the wiki, following redirects; null if none is. */
async function firstPage(names: string[]): Promise<string | null> {
  const q = await call<Query>({ action: 'query', titles: names.join('|') });
  const normalized = new Map((q.query?.normalized || []).map(n => [n.from, n.to]));
  const redirects = new Map((q.query?.redirects || []).map(r => [r.from, r.to]));
  const existing = new Set((q.query?.pages || []).filter(p => !p.missing).map(p => p.title));
  for (const name of names) {
    let title = normalized.get(name) || name;
    title = redirects.get(title) || title;
    if (existing.has(title)) return title;
  }
  return null;
}

const cache = new Map<string, Promise<WikiAcquisition | null>>();

export const wikiHttp: Wiki = {
  acquisition(pages) {
    const key = pages.join('|');
    if (!cache.has(key)) {
      const load = (async () => {
        const page = await firstPage(pages);
        if (!page) return null;
        const s = await call<Sections>({ action: 'parse', page, prop: 'sections' });
        if (!s.parse) return null;
        const { title, sections } = s.parse;
        const section = sections.find(x => ACQUISITION.test(clean(x.line.replace(/<[^>]+>/g, ''))));
        if (!section) return { title, blocks: [] };
        const t = await call<{ parse?: { text: string } }>({
          action: 'parse', page: title, prop: 'text', section: section.index, disablelimitreport: '1', disableeditsection: '1',
        });
        return { title, blocks: t.parse ? htmlToBlocks(t.parse.text) : [] };
      })();
      cache.set(key, load.catch(err => { cache.delete(key); throw err; }));
    }
    return cache.get(key)!;
  },
};
