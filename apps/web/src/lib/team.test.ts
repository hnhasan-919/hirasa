import { DEMO_CONTACTS, DEMO_MOSQUE, ScheduleSettingsSchema } from '@hirasa/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { POST as createMosque } from '@/app/api/mosques/route';
import { GET as getTeam } from '@/app/api/team/route';
import { PUT as putSchedule } from '@/app/api/schedule/route';
import { GET as listMembers, POST as addMember } from '@/app/api/members/route';
import { DELETE as removeMember, PATCH as patchMember } from '@/app/api/members/[id]/route';
import { DELETE as releaseShift, GET as listShifts, POST as postShift } from '@/app/api/shifts/route';
import { memoryStore, setStore } from './store';

const { id: _id, sample: _s, ...mosqueInput } = DEMO_MOSQUE;
const req = (method: string, body?: unknown, headers: Record<string, string> = {}, url = 'http://test/api') =>
  new Request(url, { method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) }) as never;
const ALL_LESSONS = ['greeting', 'reporting', 'helpNow'];
const JUMUAH = '2027-02-12:jumuah';

async function setup() {
  const res = await createMosque(req('POST', { mosque: mosqueInput, contacts: DEMO_CONTACTS }));
  const { teamCode, adminKey } = (await res.json()) as { teamCode: string; adminKey: string };
  const admin = { 'x-admin-key': adminKey };
  const join = async (name: string, lessons = ALL_LESSONS) => {
    const r = await addMember(req('POST', { name }, { 'x-team-code': teamCode }));
    expect(r.status).toBe(201);
    const { member, memberKey } = await r.json();
    const me = { 'x-member-key': memberKey };
    if (lessons.length) expect((await patchMember(req('PATCH', { lessons }, me), ctx(member.id))).status).toBe(200);
    return { id: member.id as string, me };
  };
  return { teamCode, admin, join };
}

beforeEach(() => setStore(memoryStore()));

describe('members', () => {
  it('a volunteer joins with a first name; only the admin sees the people list', async () => {
    const { teamCode, admin, join } = await setup();
    const { me } = await join('Test Volunteer');
    expect((await addMember(req('POST', { name: '  ' }, { 'x-team-code': teamCode }))).status).toBe(400);
    expect((await addMember(req('POST', { name: 'X' }, { 'x-team-code': 'ZZZZ-ZZZZ' }))).status).toBe(404);
    expect((await listMembers(req('GET', undefined, me))).status).toBe(403);
    const list = await (await listMembers(req('GET', undefined, admin))).json();
    expect(list.members).toHaveLength(1);
    expect(list.members[0]).toMatchObject({ name: 'Test Volunteer', role: 'volunteer', lessons: ALL_LESSONS });
  });

  it('volunteers can only change their own lessons; the admin sets roles and certifications', async () => {
    const { admin, join } = await setup();
    const a = await join('A');
    const b = await join('B', []);
    expect((await patchMember(req('PATCH', { lessons: ['greeting'] }, a.me), ctx(b.id))).status).toBe(403);
    expect((await patchMember(req('PATCH', { role: 'lead' }, a.me), ctx(a.id))).status).toBe(200); // ignored: not a self field
    const r = await patchMember(req('PATCH', { role: 'lead', certs: [{ kind: 'cpr', expires: '2027-09-01' }] }, admin), ctx(b.id));
    expect((await r.json()).member).toMatchObject({ role: 'lead', certs: [{ kind: 'cpr', expires: '2027-09-01' }] });
    const list = (await (await listMembers(req('GET', undefined, admin))).json()).members;
    expect(list.find((m: { id: string }) => m.id === a.id).role).toBe('volunteer');
  });
});

describe('lessons taught in person', () => {
  it('the admin credits a lesson, and the volunteer\'s own list never removes it', async () => {
    const { admin, join } = await setup();
    const v = await join('V', []);
    const r = await patchMember(req('PATCH', { lessons: ['greeting', 'reporting'] }, admin), ctx(v.id));
    expect((await r.json()).member.lessons).toEqual(['greeting', 'reporting']);
    // The volunteer's phone only knows about helpNow; the saved list keeps all three.
    const mine = await patchMember(req('PATCH', { lessons: ['helpNow'] }, v.me), ctx(v.id));
    expect((await mine.json()).member.lessons.sort()).toEqual(['greeting', 'helpNow', 'reporting']);
    expect((await patchMember(req('PATCH', { lessons: ['greeting'] }, admin), ctx('mem-nobody'))).status).toBe(404);
  });
});

describe('schedule and shifts', () => {
  it('the admin saves schedule settings and volunteers get them when they join', async () => {
    const { teamCode, admin } = await setup();
    const settings = ScheduleSettingsSchema.parse({ posts: ['Front door', 'Lot'], briefing: 'Radios are in the office.' });
    expect((await putSchedule(req('PUT', settings, { 'x-team-code': teamCode }))).status).toBe(403);
    expect((await putSchedule(req('PUT', { posts: [] }, admin))).status).toBe(400);
    expect((await putSchedule(req('PUT', settings, admin))).status).toBe(200);
    const team = await (await getTeam(req('GET', undefined, { 'x-team-code': teamCode }))).json();
    expect(team.schedule).toMatchObject({ posts: ['Front door', 'Lot'], briefing: 'Radios are in the office.' });
  });

  it('a trained volunteer claims an open post; a second claim on it is refused', async () => {
    const { teamCode, join } = await setup();
    const a = await join('A');
    const b = await join('B');
    expect((await postShift(req('POST', { serviceId: JUMUAH, post: 'Main entrance' }, a.me))).status).toBe(201);
    expect((await postShift(req('POST', { serviceId: JUMUAH, post: 'Main entrance' }, b.me))).status).toBe(409); // taken
    expect((await postShift(req('POST', { serviceId: JUMUAH, post: 'Parking lot' }, a.me))).status).toBe(409); // one post per service
    expect((await postShift(req('POST', { serviceId: JUMUAH, post: 'Roof' }, b.me))).status).toBe(400); // not a post
    const list = await (await listShifts(req('GET', undefined, { 'x-team-code': teamCode }, 'http://test/api/shifts?from=2027-02-01'))).json();
    expect(list.shifts).toEqual([{ serviceId: JUMUAH, post: 'Main entrance', memberId: a.id, memberName: 'A' }]);
  });

  it('a volunteer must finish the required lessons before claiming', async () => {
    const { join } = await setup();
    const c = await join('C', ['greeting']);
    expect((await postShift(req('POST', { serviceId: JUMUAH, post: 'Main entrance' }, c.me))).status).toBe(403);
  });

  it('volunteers can give up only their own post; the admin can assign and clear any', async () => {
    const { admin, join } = await setup();
    const a = await join('A');
    const b = await join('B');
    await postShift(req('POST', { serviceId: JUMUAH, post: 'Main entrance' }, a.me));
    expect((await releaseShift(req('DELETE', { serviceId: JUMUAH, post: 'Main entrance' }, b.me))).status).toBe(404);
    expect((await postShift(req('POST', { serviceId: JUMUAH, post: 'Main entrance', memberId: b.id }, admin))).status).toBe(200); // admin replaces
    expect((await postShift(req('POST', { serviceId: JUMUAH, post: 'Side entrance', memberId: 'mem-nobody' }, admin))).status).toBe(404);
    let list = await (await listShifts(req('GET', undefined, admin, 'http://test/api/shifts?from=2027-02-12'))).json();
    expect(list.shifts.map((s: { memberName: string }) => s.memberName)).toEqual(['B']);
    expect((await releaseShift(req('DELETE', { serviceId: JUMUAH, post: 'Main entrance' }, b.me))).status).toBe(200);
    list = await (await listShifts(req('GET', undefined, admin, 'http://test/api/shifts?from=2027-02-12'))).json();
    expect(list.shifts).toEqual([]);
  });

  it('removing a volunteer opens up their shifts; past shifts are not listed', async () => {
    const { admin, join } = await setup();
    const a = await join('A');
    await postShift(req('POST', { serviceId: JUMUAH, post: 'Main entrance' }, a.me));
    expect((await listShifts(req('GET', undefined, admin, 'http://test/api/shifts?from=2027-02-13')).then((r) => r.json())).shifts).toEqual([]);
    expect((await removeMember(req('DELETE', undefined, a.me), ctx(a.id))).status).toBe(403);
    expect((await removeMember(req('DELETE', undefined, admin), ctx(a.id))).status).toBe(200);
    expect((await listShifts(req('GET', undefined, admin, 'http://test/api/shifts?from=2027-02-01')).then((r) => r.json())).shifts).toEqual([]);
    expect((await postShift(req('POST', { serviceId: JUMUAH, post: 'Side entrance' }, a.me))).status).toBe(403); // key no longer works
  });
});
