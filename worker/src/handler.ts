// Tracktastic's sync service: keeps one small JSON document per Guild Wars 2 account.
//
// The caller proves which account it is with a GW2 subtoken: a short-lived token the app makes
// from the player's API key, limited to the "account" permission. The service asks the GW2 API
// whose token it is and gets back the account's permanent id, which the data is stored under.
// The player's real API key never comes here, and nothing is logged.

/** The slice of Workers KV this service uses. */
export interface Kv {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface Env {
  SYNC: Kv;
  /** Comma-separated origins allowed to call the service, e.g. "https://name.github.io,http://localhost:5173". */
  ALLOWED_ORIGINS: string;
}

/** What is stored per account. `updatedAt` is when the data last changed, in ms since 1970. */
export interface Saved { data: Record<string, unknown>; updatedAt: number }

const GW2 = 'https://api.guildwars2.com/v2';
/** Plenty for goals and ticks; stops the store being used as a dumping ground. */
export const MAX_BYTES = 256 * 1024;

type Fetch = (url: string) => Promise<Response>;

export async function handle(request: Request, env: Env, fetchGw2: Fetch = u => fetch(u)): Promise<Response> {
  const origin = request.headers.get('Origin') || '';
  const allowed = env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean);
  const cors: Record<string, string> = allowed.includes(origin) ? {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  } : { Vary: 'Origin' };
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), {
    status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

  if (!allowed.includes(origin)) return json(403, { error: 'Origin not allowed' });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (new URL(request.url).pathname !== '/v1/data') return json(404, { error: 'Not found' });

  const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get('Authorization') || '')?.[1];
  if (!token) return json(401, { error: 'Missing token' });
  const account = await accountId(token, fetchGw2);
  if (!account) return json(401, { error: 'The GW2 API did not accept the token' });
  const key = `acct:${account}`;

  if (request.method === 'GET') {
    const stored = await env.SYNC.get(key);
    return stored ? new Response(stored, { headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }) : json(404, { error: 'Nothing saved yet' });
  }

  if (request.method === 'PUT') {
    const text = await request.text();
    if (text.length > MAX_BYTES) return json(413, { error: 'Too large' });
    let body: Saved;
    try { body = JSON.parse(text); } catch { return json(400, { error: 'Not JSON' }); }
    if (!body || typeof body !== 'object' || typeof body.data !== 'object' || body.data === null || Array.isArray(body.data)
      || typeof body.updatedAt !== 'number' || !Number.isFinite(body.updatedAt)) {
      return json(400, { error: 'Expected { data: {...}, updatedAt: number }' });
    }
    // The newest copy wins: an older one (a device that was offline) gets the current one back
    const current = await env.SYNC.get(key);
    if (current) {
      const saved = JSON.parse(current) as Saved;
      if (saved.updatedAt > body.updatedAt) return json(409, saved);
    }
    const saved: Saved = { data: body.data, updatedAt: body.updatedAt };
    await env.SYNC.put(key, JSON.stringify(saved));
    return json(200, saved);
  }

  if (request.method === 'DELETE') {
    await env.SYNC.delete(key);
    return json(200, { deleted: true });
  }

  return json(405, { error: 'Method not allowed' });
}

/** The account id the GW2 API reports for the token, or null if it rejects it. */
async function accountId(token: string, fetchGw2: Fetch): Promise<string | null> {
  try {
    const res = await fetchGw2(`${GW2}/account?access_token=${encodeURIComponent(token)}`);
    if (!res.ok) return null;
    const body = await res.json() as { id?: unknown };
    return typeof body.id === 'string' && body.id ? body.id : null;
  } catch {
    return null;
  }
}
