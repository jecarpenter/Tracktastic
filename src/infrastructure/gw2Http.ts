import type { Gw2Api } from '@/application/ports';

// The GW2 API over fetch. The key only ever goes to api.guildwars2.com.

const API = 'https://api.guildwars2.com/v2';
const CHUNK = 200; // the API takes at most 200 ids per request

// The API allows about 600 requests a minute, and its errors (429, 500) carry no CORS header, so
// the browser only sees "Failed to fetch". Pace requests under the limit, keep a few in flight.
const MAX_IN_FLIGHT = 8;
const BURST = 60;
const PER_SECOND = 9;
let inFlight = 0;
const waiting: (() => void)[] = [];
let tokens = BURST, refilledAt = Date.now();

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function takeToken() {
  for (;;) {
    const now = Date.now();
    tokens = Math.min(BURST, tokens + ((now - refilledAt) / 1000) * PER_SECOND);
    refilledAt = now;
    if (tokens >= 1) { tokens--; return; }
    await sleep(((1 - tokens) / PER_SECOND) * 1000);
  }
}

async function limited<T>(fn: () => Promise<T>): Promise<T> {
  if (inFlight >= MAX_IN_FLIGHT) await new Promise<void>(resolve => waiting.push(resolve));
  else inFlight++;
  try {
    await takeToken();
    return await fn();
  } finally {
    const next = waiting.shift();
    if (next) next(); else inFlight--;
  }
}

/** A failed response, or a network error (which is how the browser reports API errors). */
class RequestFailed extends Error {
  constructor(message: string, readonly status: number | null) { super(message); }
  /** Worth splitting a batch over: a server error or no response at all, not a bad key or a 404. */
  get serverSide() { return this.status == null || this.status >= 500; }
}

async function getJSON<T>(path: string, key?: string, retries = [1000, 3000]): Promise<T> {
  // The API blocks the Authorization header cross-origin, so browser apps pass the key as a query param
  const url = API + path + (key ? (path.includes('?') ? '&' : '?') + 'access_token=' + encodeURIComponent(key) : '');
  let res: Response;
  for (let attempt = 0; ; attempt++) {
    try { res = await limited(() => fetch(url)); break; } catch {
      if (attempt >= retries.length) throw new RequestFailed(`Couldn't reach the GW2 API for ${path.split('?')[0]}`, null);
      await sleep(retries[attempt]);
    }
  }
  // 206 = some ids invalid; 404 with "all ids provided are invalid" = none matched
  if (res.status === 404) {
    const body = await res.json().catch(() => ({}));
    if (/ids provided are invalid|no such id/i.test(body.text || '')) return [] as T;
    throw new RequestFailed(body.text || `${path.split('?')[0]} returned 404`, 404);
  }
  if (!res.ok && res.status !== 206) {
    const body = await res.json().catch(() => ({}));
    throw new RequestFailed(body.text || `${path.split('?')[0]} returned ${res.status}`, res.status);
  }
  return res.json();
}

/** Ids the API fails on by themselves (some recent achievements do), skipped from then on. */
const broken = new Set<string>();

async function getMany<T>(path: string, ids: (number | string)[], key?: string): Promise<T[]> {
  const unique = [...new Set(ids)].filter(id => !broken.has(path + ':' + id));
  // Sorted, so ids the API fails on (which tend to be recent) share a batch instead of spoiling every one
  if (unique.every(id => typeof id === 'number')) (unique as number[]).sort((a, b) => a - b);
  let succeeded = 0, failure: unknown = null;
  const dropped: (number | string)[] = [];

  // One bad id fails a whole batch, so a failed batch is split up until the bad ids are on their own
  async function batch(part: (number | string)[]): Promise<T[]> {
    try {
      const page = await getJSON<T[]>(`${path}?ids=${part.join(',')}`, key, part.length > 1 ? [] : [2000]);
      succeeded++;
      return page;
    } catch (e) {
      if (!(e instanceof RequestFailed) || !e.serverSide) throw e;
      failure = e;
      if (part.length === 1) { dropped.push(part[0]); return []; }
      const size = Math.ceil(part.length / 4), pieces = [];
      for (let i = 0; i < part.length; i += size) pieces.push(part.slice(i, i + size));
      return (await Promise.all(pieces.map(batch))).flat();
    }
  }

  const batches = [];
  for (let i = 0; i < unique.length; i += CHUNK) batches.push(unique.slice(i, i + CHUNK));
  const pages = await Promise.all(batches.map(batch));
  if (failure && !succeeded) throw failure; // nothing worked at all: offline, or the API is down
  dropped.forEach(id => broken.add(path + ':' + id));
  return pages.flat().filter(x => x != null);
}

export const gw2Http: Gw2Api = {
  get: path => getJSON(path),
  getWithKey: (path, key) => getJSON(path, key),
  getMany: (path, ids) => getMany(path, ids),
  getManyWithKey: (path, ids, key) => getMany(path, ids, key),
};
