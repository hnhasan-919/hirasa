import { PGlite } from '@electric-sql/pglite';
import { DEMO_CONTACTS, DEMO_MOSQUE, newId } from '@hirasa/shared';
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

  expect(await store.setIncidentStatus('other', inc.id, 'resolved')).toBe(false);
  expect(await store.setIncidentStatus('m-test', inc.id, 'resolved')).toBe(true);
  expect((await store.listIncidents('m-test'))[0].status).toBe('resolved');

  await store.updateMosque('m-test', { ...mosque, name: 'Renamed' }, []);
  expect((await store.findByTeamCode('team-hash'))?.mosque.name).toBe('Renamed');

  await store.deleteMosque('m-test');
  expect(await store.findByTeamCode('team-hash')).toBeNull();
  expect(await store.listIncidents('m-test')).toHaveLength(0);
  await db.close();
}, 30000);
