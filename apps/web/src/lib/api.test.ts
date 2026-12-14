import { DEMO_CONTACTS, DEMO_MOSQUE, newId } from '@hirasa/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { DELETE as deleteMosque, POST as createMosque, PUT as updateMosque } from '@/app/api/mosques/route';
import { GET as getTeam } from '@/app/api/team/route';
import { GET as listIncidents, POST as postIncident } from '@/app/api/incidents/route';
import { PATCH as patchIncident } from '@/app/api/incidents/[id]/route';
import { memoryStore, setStore } from './store';

const { id: _id, sample: _s, ...mosqueInput } = DEMO_MOSQUE;
const req = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request('http://test/api', { method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });
const report = (extra: object = {}) => ({ id: newId('inc'), type: 'suspicious', source: 'report', reportKind: 'vehicle', description: 'Car idling by the side door', entrance: 'Side entrance', createdAt: new Date().toISOString(), practice: false, ...extra });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) }) as never;

async function register() {
  const res = await createMosque(req('POST', { mosque: mosqueInput, contacts: DEMO_CONTACTS }));
  expect(res.status).toBe(201);
  return (await res.json()) as { mosque: { id: string }; teamCode: string; adminKey: string };
}

beforeEach(() => setStore(memoryStore()));

describe('setup and joining', () => {
  it('registers a masjid and returns a team code like ABCD-EFGH', async () => {
    const { teamCode, adminKey } = await register();
    expect(teamCode).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(adminKey.length).toBeGreaterThan(20);
  });

  it('a volunteer joins with the team code (any case, with or without dash)', async () => {
    const { teamCode } = await register();
    const res = await getTeam(req('GET', undefined, { 'x-team-code': teamCode.toLowerCase().replace('-', ' ') }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.mosque.name).toBe('Masjid An-Noor');
    expect(body.contacts).toHaveLength(DEMO_CONTACTS.length);
  });

  it('a wrong team code is refused', async () => {
    await register();
    expect((await getTeam(req('GET', undefined, { 'x-team-code': 'ZZZZ-ZZZZ' }))).status).toBe(404);
  });

  it('only the admin key can update the masjid', async () => {
    const { teamCode, adminKey } = await register();
    const body = { mosque: { ...mosqueInput, name: 'Masjid An-Noor (updated)' }, contacts: [] };
    expect((await updateMosque(req('PUT', body, { 'x-team-code': teamCode }))).status).toBe(403);
    expect((await updateMosque(req('PUT', body, { 'x-admin-key': adminKey }))).status).toBe(200);
    const team = await (await getTeam(req('GET', undefined, { 'x-team-code': teamCode }))).json();
    expect(team.mosque.name).toBe('Masjid An-Noor (updated)');
  });

  it('only the admin key can delete the masjid, and it erases its reports', async () => {
    const { teamCode, adminKey } = await register();
    const other = await register();
    await postIncident(req('POST', report(), { 'x-team-code': teamCode }));
    await postIncident(req('POST', report(), { 'x-team-code': other.teamCode }));
    expect((await deleteMosque(req('DELETE', undefined, { 'x-team-code': teamCode }))).status).toBe(403);
    expect((await deleteMosque(req('DELETE', undefined, { 'x-admin-key': adminKey }))).status).toBe(200);
    expect((await getTeam(req('GET', undefined, { 'x-team-code': teamCode }))).status).toBe(404);
    expect((await listIncidents(req('GET', undefined, { 'x-admin-key': adminKey }))).status).toBe(403);
    // The other masjid is untouched.
    const log = await (await listIncidents(req('GET', undefined, { 'x-admin-key': other.adminKey }))).json();
    expect(log.incidents).toHaveLength(1);
  });

  it('rejects incomplete setup', async () => {
    expect((await createMosque(req('POST', { mosque: { name: '' } }))).status).toBe(400);
  });
});

describe('incidents', () => {
  it('a volunteer report reaches the admin incident log', async () => {
    const { teamCode, adminKey } = await register();
    const r = report();
    expect((await postIncident(req('POST', r, { 'x-team-code': teamCode }))).status).toBe(201);
    const log = await (await listIncidents(req('GET', undefined, { 'x-admin-key': adminKey }))).json();
    expect(log.incidents).toHaveLength(1);
    expect(log.incidents[0]).toMatchObject({ id: r.id, status: 'open', entrance: 'Side entrance' });
  });

  it('sending the same report twice (a retry) does not duplicate it', async () => {
    const { teamCode, adminKey } = await register();
    const r = report();
    await postIncident(req('POST', r, { 'x-team-code': teamCode }));
    expect((await postIncident(req('POST', r, { 'x-team-code': teamCode }))).status).toBe(200);
    const log = await (await listIncidents(req('GET', undefined, { 'x-admin-key': adminKey }))).json();
    expect(log.incidents).toHaveLength(1);
  });

  it('refuses practice records', async () => {
    const { teamCode } = await register();
    expect((await postIncident(req('POST', report({ practice: true }), { 'x-team-code': teamCode }))).status).toBe(400);
  });

  it('volunteers cannot read the log; strangers cannot post', async () => {
    const { teamCode } = await register();
    expect((await listIncidents(req('GET', undefined, { 'x-team-code': teamCode }))).status).toBe(403);
    expect((await postIncident(req('POST', report(), { 'x-team-code': 'ZZZZ-ZZZZ' }))).status).toBe(403);
  });

  it('one masjid cannot see or change another masjid’s incidents', async () => {
    const a = await register();
    const b = await register();
    const r = report();
    await postIncident(req('POST', r, { 'x-team-code': a.teamCode }));
    const logB = await (await listIncidents(req('GET', undefined, { 'x-admin-key': b.adminKey }))).json();
    expect(logB.incidents).toHaveLength(0);
    expect((await patchIncident(req('PATCH', { status: 'resolved' }, { 'x-admin-key': b.adminKey }), ctx(r.id))).status).toBe(404);
  });

  it('the admin can mark an incident resolved', async () => {
    const { teamCode, adminKey } = await register();
    const r = report();
    await postIncident(req('POST', r, { 'x-team-code': teamCode }));
    expect((await patchIncident(req('PATCH', { status: 'resolved' }, { 'x-admin-key': adminKey }), ctx(r.id))).status).toBe(200);
    const log = await (await listIncidents(req('GET', undefined, { 'x-admin-key': adminKey }))).json();
    expect(log.incidents[0].status).toBe('resolved');
  });

  it('the admin can write up an incident afterwards; volunteers cannot', async () => {
    const { teamCode, adminKey } = await register();
    const r = report({ source: 'help', description: '' });
    await postIncident(req('POST', r, { 'x-team-code': teamCode }));
    const patch = {
      description: 'Smoke from the kitchen during Isha.',
      entrance: null,
      writeUp: { people: 'Volunteer at the main door; the imam', actions: 'Cleared the hall, called 911.', police: 'came', policeReport: 'R-123', writtenBy: 'Admin' },
    };
    expect((await patchIncident(req('PATCH', patch, { 'x-team-code': teamCode }), ctx(r.id))).status).toBe(403);
    expect((await patchIncident(req('PATCH', {}, { 'x-admin-key': adminKey }), ctx(r.id))).status).toBe(400);
    expect((await patchIncident(req('PATCH', patch, { 'x-admin-key': adminKey }), ctx(r.id))).status).toBe(200);
    const [i] = (await (await listIncidents(req('GET', undefined, { 'x-admin-key': adminKey }))).json()).incidents;
    expect(i.description).toBe(patch.description);
    expect(i.entrance).toBeUndefined();
    expect(i.writeUp).toMatchObject({ police: 'came', policeReport: 'R-123', actions: 'Cleared the hall, called 911.', injuries: '' });
    expect(i.status).toBe('open');
  });
});

it('without a database in production, the API says so calmly (503)', async () => {
  setStore(null);
  const res = await getTeam(req('GET', undefined, { 'x-team-code': 'ABCD-EFGH' }));
  expect(res.status).toBe(503);
  expect(res.headers.get('access-control-allow-origin')).toBe('*');
});
