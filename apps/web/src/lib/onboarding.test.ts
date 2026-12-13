import { DEMO_MOSQUE } from '@hirasa/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as createMosque } from '@/app/api/mosques/route';
import { POST as readTimes } from '@/app/api/onboarding/prayer-times/route';
import { POST as suggest } from '@/app/api/onboarding/suggestions/route';
import { POST as details } from '@/app/api/onboarding/contact-details/route';
import { memoryStore, setStore } from './store';

// All data here is fictional: example.org pages and 555-01xx numbers.
const { id: _id, sample: _s, ...mosqueInput } = DEMO_MOSQUE;
const req = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://test/api', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });

async function admin() {
  const res = await createMosque(req({ mosque: mosqueInput, contacts: [] }));
  return { 'x-admin-key': ((await res.json()) as { adminKey: string }).adminKey };
}

const realFetch = globalThis.fetch;
const exaCalls: Array<{ path: string; body: Record<string, unknown> }> = [];
function fakeExa(reply: (path: string, body: Record<string, unknown>) => unknown) {
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const u = String(input);
    expect(u.startsWith('https://api.exa.ai/')).toBe(true);
    expect((init?.headers as Record<string, string>)['x-api-key']).toBe('test-exa-key');
    const path = new URL(u).pathname;
    const body = JSON.parse(String(init?.body));
    exaCalls.push({ path, body });
    return Response.json(reply(path, body));
  }) as typeof fetch;
}

beforeEach(() => {
  setStore(memoryStore());
  exaCalls.length = 0;
  process.env.EXA_API_KEY = 'test-exa-key';
});
afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.EXA_API_KEY;
});

describe('prayer times from the website', () => {
  it("reads iqamah times from the page, with the summary filling gaps", async () => {
    const a = await admin();
    fakeExa(() => ({
      results: [{ url: 'https://example.org/prayer', text: 'Fajr 5:45 AM 6:15 AM\nIsha 7:00 PM 7:30 PM\nJummah 1:30 PM', summary: '{"dhuhr":"1:45 PM","isha":"7:00 PM"}' }],
    }));
    const res = await readTimes(req({ url: 'example.org/prayer' }, a));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ times: { fajr: '06:15', dhuhr: '13:45', isha: '19:30' }, jumuah: '13:30', source: 'https://example.org/prayer' });
    expect(exaCalls[0].body.urls).toEqual(['https://example.org/prayer']);
  });

  it('is admin only, refuses bad addresses, and says when search is not set up', async () => {
    const a = await admin();
    expect((await readTimes(req({ url: 'example.org' }))).status).toBe(403);
    expect((await readTimes(req({ url: 'localhost:3000' }, a))).status).toBe(400);
    delete process.env.EXA_API_KEY;
    expect((await readTimes(req({ url: 'example.org' }, a))).status).toBe(503);
  });
});

describe('contact suggestions', () => {
  it('suggests one place per kind from the masjid address, then fills in details without 911', async () => {
    const a = await admin();
    fakeExa((path, body) => {
      const q = String(body.query);
      if (q.includes('police')) return { output: { content: { name: 'Springfield Police Department', address: '1 Example Plaza' }, grounding: [{ field: 'name', citations: [{ url: 'https://example.org/police' }] }] } };
      if (q.includes('hospital')) return { output: { content: '{"name":"Springfield General Hospital"}' }, results: [{ url: 'https://example.org/hospital' }] };
      if (q.includes(': non-emergency')) return { output: { content: { phone: '911', address: '1 Example Plaza' } } };
      if (q.includes(': main phone')) return { output: { content: { phone: '(555) 010-0199', website: 'https://example.org/hospital', email: 'not an email' } } };
      return { output: { content: {} } };
    });
    const res = await suggest(req({}, a));
    const { suggestions } = await res.json();
    expect(suggestions).toEqual([
      { kind: 'police', name: 'Springfield Police Department', address: '1 Example Plaza', source: 'https://example.org/police' },
      { kind: 'hospital', name: 'Springfield General Hospital', source: 'https://example.org/hospital' },
    ]);
    expect(String(exaCalls[0].body.query)).toContain(mosqueInput.address);

    const d = await (await details(req({ items: suggestions }, a))).json();
    expect(d.details[0].phone).toBeUndefined(); // 911 is never saved as a contact number
    expect(d.details[1]).toMatchObject({ phone: '(555) 010-0199', website: 'https://example.org/hospital' });
    expect(d.details[1].email).toBeUndefined();
  });

  it('a failed search just leaves that kind out', async () => {
    const a = await admin();
    globalThis.fetch = vi.fn(async () => new Response('busy', { status: 429 })) as typeof fetch;
    expect((await (await suggest(req({}, a))).json()).suggestions).toEqual([]);
    expect((await details(req({ items: [] }, a))).status).toBe(400);
  });
});
