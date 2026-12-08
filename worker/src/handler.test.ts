import { describe, expect, it } from 'vitest';
import { handle, MAX_BYTES, type Env } from './handler';

const SITE = 'https://example.github.io';

function setup() {
  const data = new Map<string, string>();
  const env: Env = {
    SYNC: {
      get: async k => data.get(k) ?? null,
      put: async (k, v) => { data.set(k, v); },
      delete: async k => { data.delete(k); },
    },
    ALLOWED_ORIGINS: `${SITE}, http://localhost:5173`,
  };
  // A fake GW2 API: token "good-a" belongs to account A, "good-b" to account B
  const accounts: Record<string, string> = { 'good-a': 'AAAA-1111', 'good-b': 'BBBB-2222' };
  const gw2 = async (url: string) => {
    const token = new URL(url).searchParams.get('access_token') || '';
    return accounts[token]
      ? new Response(JSON.stringify({ id: accounts[token], name: 'Someone.1234' }))
      : new Response(JSON.stringify({ text: 'Invalid access token' }), { status: 401 });
  };
  const call = (method: string, opts: { token?: string; body?: unknown; origin?: string; path?: string } = {}) => handle(
    new Request(`https://sync.example${opts.path ?? '/v1/data'}`, {
      method,
      headers: {
        Origin: opts.origin ?? SITE,
        ...(opts.token && { Authorization: `Bearer ${opts.token}` }),
      },
      body: opts.body === undefined ? undefined : typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body),
    }),
    env, gw2,
  );
  return { data, call };
}

describe('sync worker', () => {
  it('saves and returns data per account', async () => {
    const { call, data } = setup();
    expect((await call('GET', { token: 'good-a' })).status).toBe(404);

    const put = await call('PUT', { token: 'good-a', body: { data: { tracked: [{ id: 'aurora' }] }, updatedAt: 100 } });
    expect(put.status).toBe(200);
    expect([...data.keys()]).toEqual(['acct:AAAA-1111']);

    const got = await call('GET', { token: 'good-a' });
    expect(await got.json()).toEqual({ data: { tracked: [{ id: 'aurora' }] }, updatedAt: 100 });
    // Another account sees nothing of it
    expect((await call('GET', { token: 'good-b' })).status).toBe(404);
  });

  it('keeps the newest copy and hands it back to an older writer', async () => {
    const { call } = setup();
    await call('PUT', { token: 'good-a', body: { data: { manual: { x: true } }, updatedAt: 200 } });
    const stale = await call('PUT', { token: 'good-a', body: { data: { manual: {} }, updatedAt: 150 } });
    expect(stale.status).toBe(409);
    expect(await stale.json()).toEqual({ data: { manual: { x: true } }, updatedAt: 200 });
    expect((await call('PUT', { token: 'good-a', body: { data: { manual: { y: 1 } }, updatedAt: 300 } })).status).toBe(200);
  });

  it('deletes an account\'s data', async () => {
    const { call, data } = setup();
    await call('PUT', { token: 'good-a', body: { data: {}, updatedAt: 1 } });
    expect((await call('DELETE', { token: 'good-a' })).status).toBe(200);
    expect(data.size).toBe(0);
  });

  it('rejects missing or invalid tokens', async () => {
    const { call } = setup();
    expect((await call('GET')).status).toBe(401);
    expect((await call('GET', { token: 'made-up' })).status).toBe(401);
  });

  it('only answers the allowed sites, with CORS headers for them', async () => {
    const { call } = setup();
    expect((await call('GET', { token: 'good-a', origin: 'https://evil.example' })).status).toBe(403);
    const pre = await call('OPTIONS');
    expect(pre.status).toBe(204);
    expect(pre.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
    expect(pre.headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
  });

  it('refuses malformed or oversized bodies and unknown paths', async () => {
    const { call } = setup();
    expect((await call('PUT', { token: 'good-a', body: 'not json' })).status).toBe(400);
    expect((await call('PUT', { token: 'good-a', body: { data: [], updatedAt: 1 } })).status).toBe(400);
    expect((await call('PUT', { token: 'good-a', body: { data: {}, updatedAt: 'soon' } })).status).toBe(400);
    expect((await call('PUT', { token: 'good-a', body: { data: { big: 'x'.repeat(MAX_BYTES) }, updatedAt: 1 } })).status).toBe(413);
    expect((await call('GET', { token: 'good-a', path: '/other' })).status).toBe(404);
  });
});
