import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gw2Http } from './gw2Http';

// A fake API where some ids fail the whole request, as a few recent achievements do
function stubApi(bad: Set<number>, down = false) {
  const calls: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    calls.push(url);
    if (down) throw new TypeError('Failed to fetch');
    const ids = new URL(url).searchParams.get('ids')!.split(',').map(Number);
    if (ids.some(id => bad.has(id))) throw new TypeError('Failed to fetch'); // a 500 without CORS headers
    return new Response(JSON.stringify(ids.map(id => ({ id }))), { status: 200 });
  }));
  return calls;
}

async function settle<T>(promise: Promise<T>): Promise<T> {
  let done = false;
  const result = promise.finally(() => { done = true; });
  result.catch(() => {}); // handled by the caller, after it settles
  while (!done) await vi.advanceTimersByTimeAsync(1000);
  return result;
}

describe('getMany', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('returns everything except the ids the API fails on', async () => {
    const ids = Array.from({ length: 450 }, (_, i) => 450 - i); // unsorted, as the API lists them
    stubApi(new Set([7, 300]));
    const got = await settle(gw2Http.getMany<{ id: number }>('/things', ids));
    expect(got.map(x => x.id).sort((a, b) => a - b)).toEqual(ids.filter(id => id !== 7 && id !== 300).sort((a, b) => a - b));
  });

  it('skips ids it already found broken', async () => {
    stubApi(new Set([5]));
    await settle(gw2Http.getMany('/others', [4, 5, 6]));
    const calls = stubApi(new Set([5]));
    await settle(gw2Http.getMany('/others', [4, 5, 6]));
    expect(calls).toHaveLength(1);
  });

  it('fails when nothing can be fetched', async () => {
    stubApi(new Set(), true);
    await expect(settle(gw2Http.getMany('/offline', [1, 2, 3]))).rejects.toThrow(/Couldn't reach/);
  });
});
