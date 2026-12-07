import type { Gw2Api } from '@/application/ports';

// The GW2 API over fetch. The key only ever goes to api.guildwars2.com.

const API = 'https://api.guildwars2.com/v2';
const CHUNK = 200; // the API takes at most 200 ids per request

async function getJSON<T>(path: string, key?: string): Promise<T> {
  // The API blocks the Authorization header cross-origin, so browser apps pass the key as a query param
  const url = API + path + (key ? (path.includes('?') ? '&' : '?') + 'access_token=' + encodeURIComponent(key) : '');
  const res = await fetch(url);
  // 206 = some ids invalid; 404 with "all ids provided are invalid" = none matched
  if (res.status === 404) {
    const body = await res.json().catch(() => ({}));
    if (/ids provided are invalid|no such id/i.test(body.text || '')) return [] as T;
    throw new Error(body.text || `${path.split('?')[0]} returned 404`);
  }
  if (!res.ok && res.status !== 206) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.text || `${path.split('?')[0]} returned ${res.status}`);
  }
  return res.json();
}

function chunks<T>(ids: T[]): T[][] {
  const unique = [...new Set(ids)], out: T[][] = [];
  for (let i = 0; i < unique.length; i += CHUNK) out.push(unique.slice(i, i + CHUNK));
  return out;
}

async function getMany<T>(path: string, ids: (number | string)[], key?: string): Promise<T[]> {
  const pages = await Promise.all(chunks(ids).map(c => getJSON<T[]>(`${path}?ids=${c.join(',')}`, key)));
  return pages.flat().filter(x => x != null);
}

export const gw2Http: Gw2Api = {
  get: path => getJSON(path),
  getWithKey: (path, key) => getJSON(path, key),
  getMany: (path, ids) => getMany(path, ids),
  getManyWithKey: (path, ids, key) => getMany(path, ids, key),
};
