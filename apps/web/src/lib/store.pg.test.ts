import { PGlite } from '@electric-sql/pglite';
import { DEMO_CONTACTS, DEMO_MOSQUE, newId, ScheduleSettingsSchema } from '@hirasa/shared';
import { expect, it } from 'vitest';
import { postgresStore } from './store';

/** Runs the real Postgres SQL against an in-process Postgres (PGlite), so production queries are tested. */
it('Postgres store: create, find, report, dedupe, resolve', async () => {
  const db = new PGlite();
  const store = postgresStore(async (text, params) => (await db.query(text, params)).rows as Record<string, unknown>[]);
  const mosque = { ...DEMO_MOSQUE, id: 'm-test', sample: false };

  await store.createMosque(mosque, DEMO_CONTACTS, 'team-hash', 'admin-hash');
  const found = await store.findByTeamCode('team-hash');
  expect(found?.mosque).toMatchObject({ id: 'm-test', name: 'Masjid An-Noor', entrances: mosque.entrances });
  expect(found?.contacts).toHaveLength(DEMO_CONTACTS.length);
  expect(await store.findByTeamCode('nope')).toBeNull();
  expect((await store.findByAdminKey('admin-hash'))?.mosque.id).toBe('m-test');

  const inc = { id: newId('inc'), type: 'suspicious' as const, source: 'report' as const, reportKind: 'item' as const, description: 'Bag left by the shoe racks', entrance: 'Main entrance', createdAt: new Date().toISOString(), practice: false as const };
  expect(await store.addIncident('m-test', inc)).toEqual({ created: true });
  expect(await store.addIncident('m-test', inc)).toEqual({ created: false });

  const list = await store.listIncidents('m-test');
  expect(list).toHaveLength(1);
  expect(list[0]).toMatchObject({ id: inc.id, reportKind: 'item', status: 'open', createdAt: inc.createdAt });

  expect(await store.updateIncident('other', inc.id, { status: 'resolved' })).toBe(false);
  expect(await store.updateIncident('m-test', inc.id, { status: 'resolved' })).toBe(true);
  expect((await store.listIncidents('m-test'))[0].status).toBe('resolved');
  expect(await store.updateIncident('m-test', inc.id, { description: 'Updated', entrance: null, writeUp: { people: '', actions: 'Moved the bag', policeReport: '', injuries: '', damage: '', followUp: '', writtenBy: 'A', police: 'called' } })).toBe(true);
  expect((await store.listIncidents('m-test'))[0]).toMatchObject({ status: 'resolved', description: 'Updated', entrance: undefined, writeUp: { police: 'called', actions: 'Moved the bag' } });

  await store.updateMosque('m-test', { ...mosque, name: 'Renamed' }, []);
  expect((await store.findByTeamCode('team-hash'))?.mosque.name).toBe('Renamed');

  // Phase 3: schedule, members, shifts
  await store.updateSchedule('m-test', ScheduleSettingsSchema.parse({ posts: ['Front', 'Lot'], briefing: 'Hi' }));
  expect((await store.findByAdminKey('admin-hash'))?.schedule).toMatchObject({ posts: ['Front', 'Lot'], briefing: 'Hi' });
  const member = { id: 'mem-1', name: 'Test', role: 'volunteer' as const, lessons: [], certs: [], joinedAt: new Date().toISOString(), sample: false };
  await store.createMember('m-test', member, 'member-hash');
  expect(await store.findMemberByKey('member-hash')).toMatchObject({ mosqueId: 'm-test', member: { name: 'Test' }, schedule: { posts: ['Front', 'Lot'] } });
  expect(await store.updateMember('other', 'mem-1', { role: 'lead' })).toBeNull();
  expect(await store.updateMember('m-test', 'mem-1', { lessons: ['greeting'], certs: [{ kind: 'cpr', expires: '2027-01-01' }] })).toMatchObject({ role: 'volunteer', lessons: ['greeting'], certs: [{ kind: 'cpr' }] });
  expect(await store.claimShift('m-test', '2027-02-12:jumuah', 'Front', 'mem-1')).toBe('ok');
  expect(await store.claimShift('m-test', '2027-02-12:jumuah', 'Lot', 'mem-1')).toBe('busy');
  await store.createMember('m-test', { ...member, id: 'mem-2', name: 'Two' }, 'member-hash-2');
  expect(await store.claimShift('m-test', '2027-02-12:jumuah', 'Front', 'mem-2')).toBe('taken');
  expect(await store.assignShift('m-test', '2027-02-12:jumuah', 'Lot', 'mem-2')).toBe('ok');
  expect(await store.listShifts('m-test', '2027-02-01')).toEqual([
    { serviceId: '2027-02-12:jumuah', post: 'Front', memberId: 'mem-1', memberName: 'Test' },
    { serviceId: '2027-02-12:jumuah', post: 'Lot', memberId: 'mem-2', memberName: 'Two' },
  ]);
  expect(await store.releaseShift('m-test', '2027-02-12:jumuah', 'Front', 'mem-2')).toBe(false);
  expect(await store.deleteMember('m-test', 'mem-2')).toBe(true);
  expect(await store.listShifts('m-test', '2027-02-01')).toHaveLength(1);

  await store.deleteMosque('m-test');
  expect(await store.findMemberByKey('member-hash')).toBeNull();
  expect(await store.findByTeamCode('team-hash')).toBeNull();
  expect(await store.listIncidents('m-test')).toHaveLength(0);
  await db.close();
}, 30000);
