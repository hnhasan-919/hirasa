import {
  ContactSchema,
  IncidentSchema,
  MemberSchema,
  MosqueSchema,
  scheduleFor,
  type Cert,
  type Contact,
  type Incident,
  type IncidentPatch,
  type IncidentUpload,
  type LessonId,
  type Member,
  type MemberRole,
  type Mosque,
  type MosqueInput,
  type ScheduleSettings,
  type Shift,
} from '@hirasa/shared';
import { z } from 'zod';

/**
 * Where Hirasa keeps shared team data. Two versions:
 *  - Postgres (Neon) in production, when DATABASE_URL is set
 *  - in memory for tests and local development
 * Secrets arrive already hashed; the store never sees a raw team code or admin key.
 */
export type MemberPatch = { name?: string; role?: MemberRole; lessons?: LessonId[]; certs?: Cert[] };
export type Found = { mosque: Mosque; contacts: Contact[]; schedule: ScheduleSettings };

export interface Store {
  createMosque(m: Mosque, contacts: Contact[], teamCodeHash: string, adminKeyHash: string): Promise<void>;
  findByTeamCode(hash: string): Promise<Found | null>;
  findByAdminKey(hash: string): Promise<Found | null>;
  updateMosque(id: string, m: MosqueInput, contacts: Contact[]): Promise<void>;
  /** The admin's email for incident reports. Never part of what volunteers receive. */
  setAdminEmail(mosqueId: string, email: string | null): Promise<void>;
  getAdminEmail(mosqueId: string): Promise<string | null>;
  /** Same id twice is ignored, so a phone can safely retry after a bad connection. */
  addIncident(mosqueId: string, i: IncidentUpload): Promise<{ created: boolean }>;
  listIncidents(mosqueId: string, limit?: number): Promise<Incident[]>;
  /** false if the incident isn't in this masjid. */
  updateIncident(mosqueId: string, id: string, patch: IncidentPatch): Promise<boolean>;
  updateSchedule(mosqueId: string, s: ScheduleSettings): Promise<void>;

  createMember(mosqueId: string, m: Member, keyHash: string): Promise<void>;
  findMemberByKey(hash: string): Promise<{ member: Member; mosqueId: string; schedule: ScheduleSettings } | null>;
  listMembers(mosqueId: string): Promise<Member[]>;
  /** null if the member isn't in this masjid. */
  updateMember(mosqueId: string, id: string, patch: MemberPatch): Promise<Member | null>;
  /** Also frees their shifts. */
  deleteMember(mosqueId: string, id: string): Promise<boolean>;

  /** Shifts for services on or after this date (YYYY-MM-DD). */
  listShifts(mosqueId: string, fromDate: string): Promise<Shift[]>;
  /** taken = someone has that post; busy = this member already has a post at that service. */
  claimShift(mosqueId: string, serviceId: string, post: string, memberId: string): Promise<'ok' | 'taken' | 'busy'>;
  /** Admin: put a member on a post (replacing whoever was there), or clear it with memberId null. */
  assignShift(mosqueId: string, serviceId: string, post: string, memberId: string | null): Promise<'ok' | 'busy'>;
  /** With memberId, only that member's own shift is released. */
  releaseShift(mosqueId: string, serviceId: string, post: string, memberId?: string): Promise<boolean>;
  /** Erases the masjid and every report it has (incidents cascade). */
  deleteMosque(id: string): Promise<void>;
}

type Row = Record<string, unknown>;
/** Runs one parameterized query ($1, $2 …) and returns rows. Matches Neon's sql.query and PGlite. */
export type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

export const SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS mosques (
    id TEXT PRIMARY KEY,
    profile JSONB NOT NULL,
    contacts JSONB NOT NULL DEFAULT '[]'::jsonb,
    team_code_hash TEXT NOT NULL UNIQUE,
    admin_key_hash TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS incidents (
    id TEXT PRIMARY KEY,
    mosque_id TEXT NOT NULL REFERENCES mosques(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    source TEXT NOT NULL,
    report_kind TEXT,
    channel TEXT,
    description TEXT NOT NULL DEFAULT '',
    entrance TEXT,
    status TEXT NOT NULL DEFAULT 'open',
    created_at TIMESTAMPTZ NOT NULL,
    received_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS incidents_mosque_created ON incidents (mosque_id, created_at DESC)`,
  // Phase 3
  `ALTER TABLE mosques ADD COLUMN IF NOT EXISTS schedule JSONB NOT NULL DEFAULT '{}'::jsonb`,
  `CREATE TABLE IF NOT EXISTS members (
    id TEXT PRIMARY KEY,
    mosque_id TEXT NOT NULL REFERENCES mosques(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'volunteer',
    lessons JSONB NOT NULL DEFAULT '[]'::jsonb,
    certs JSONB NOT NULL DEFAULT '[]'::jsonb,
    member_key_hash TEXT NOT NULL UNIQUE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS members_mosque ON members (mosque_id)`,
  `CREATE TABLE IF NOT EXISTS shifts (
    mosque_id TEXT NOT NULL REFERENCES mosques(id) ON DELETE CASCADE,
    service_id TEXT NOT NULL,
    post TEXT NOT NULL,
    member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (mosque_id, service_id, post)
  )`,
  // Incident write-ups
  `ALTER TABLE incidents ADD COLUMN IF NOT EXISTS write_up JSONB`,
  `ALTER TABLE mosques ADD COLUMN IF NOT EXISTS admin_email TEXT`,
];

const ContactList = z.array(ContactSchema);

const jsonCol = (v: unknown) => (typeof v === 'string' ? JSON.parse(v) : v);
const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());

function rowToMosque(r: Row): Found {
  const mosque = MosqueSchema.parse({ ...jsonCol(r.profile), id: r.id });
  return { mosque, contacts: ContactList.parse(jsonCol(r.contacts)), schedule: scheduleFor(jsonCol(r.schedule), mosque.entrances) };
}

function rowToMember(r: Row): Member {
  return MemberSchema.parse({ id: r.id, name: r.name, role: r.role, lessons: jsonCol(r.lessons), certs: jsonCol(r.certs), joinedAt: iso(r.joined_at) });
}

function rowToIncident(r: Row): Incident {
  return IncidentSchema.parse({
    id: r.id,
    mosqueId: r.mosque_id,
    type: r.type,
    source: r.source,
    reportKind: r.report_kind ?? undefined,
    channel: r.channel ?? undefined,
    description: r.description,
    entrance: r.entrance ?? undefined,
    status: r.status,
    createdAt: iso(r.created_at),
    practice: false,
    writeUp: r.write_up ? jsonCol(r.write_up) : undefined,
  });
}

export function postgresStore(q: Query): Store {
  let ready: Promise<void> | null = null;
  // Creates the tables the first time the server talks to a new database.
  const ensure = () => (ready ??= (async () => { for (const s of SCHEMA_SQL) await q(s); })().catch((e) => { ready = null; throw e; }));
  const profileOf = ({ id: _id, sample: _s, ...rest }: Mosque) => rest;

  return {
    async createMosque(m, contacts, teamCodeHash, adminKeyHash) {
      await ensure();
      await q(`INSERT INTO mosques (id, profile, contacts, team_code_hash, admin_key_hash) VALUES ($1, $2, $3, $4, $5)`, [
        m.id, JSON.stringify(profileOf(m)), JSON.stringify(contacts), teamCodeHash, adminKeyHash,
      ]);
    },
    async findByTeamCode(hash) {
      await ensure();
      const rows = await q(`SELECT id, profile, contacts, schedule FROM mosques WHERE team_code_hash = $1`, [hash]);
      return rows[0] ? rowToMosque(rows[0]) : null;
    },
    async findByAdminKey(hash) {
      await ensure();
      const rows = await q(`SELECT id, profile, contacts, schedule FROM mosques WHERE admin_key_hash = $1`, [hash]);
      return rows[0] ? rowToMosque(rows[0]) : null;
    },
    async updateMosque(id, m, contacts) {
      await ensure();
      await q(`UPDATE mosques SET profile = $2, contacts = $3, updated_at = now() WHERE id = $1`, [id, JSON.stringify(m), JSON.stringify(contacts)]);
    },
    async setAdminEmail(mosqueId, email) {
      await ensure();
      await q(`UPDATE mosques SET admin_email = $2, updated_at = now() WHERE id = $1`, [mosqueId, email]);
    },
    async getAdminEmail(mosqueId) {
      await ensure();
      const rows = await q(`SELECT admin_email FROM mosques WHERE id = $1`, [mosqueId]);
      return (rows[0]?.admin_email as string | null | undefined) ?? null;
    },
    async addIncident(mosqueId, i) {
      await ensure();
      const rows = await q(
        `INSERT INTO incidents (id, mosque_id, type, source, report_kind, channel, description, entrance, created_at, write_up)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) ON CONFLICT (id) DO NOTHING RETURNING id`,
        [i.id, mosqueId, i.type, i.source, i.reportKind ?? null, i.channel ?? null, i.description, i.entrance ?? null, i.createdAt, i.writeUp ? JSON.stringify(i.writeUp) : null],
      );
      return { created: rows.length > 0 };
    },
    async listIncidents(mosqueId, limit = 200) {
      await ensure();
      const rows = await q(`SELECT * FROM incidents WHERE mosque_id = $1 ORDER BY created_at DESC LIMIT $2`, [mosqueId, limit]);
      return rows.map(rowToIncident);
    },
    async updateIncident(mosqueId, id, patch) {
      await ensure();
      const sets: string[] = [];
      const params: unknown[] = [mosqueId, id];
      const set = (col: string, v: unknown) => {
        params.push(v);
        sets.push(`${col} = $${params.length}`);
      };
      if (patch.status !== undefined) set('status', patch.status);
      if (patch.description !== undefined) set('description', patch.description);
      if (patch.entrance !== undefined) set('entrance', patch.entrance);
      if (patch.writeUp !== undefined) set('write_up', JSON.stringify(patch.writeUp));
      if (!sets.length) return false;
      const rows = await q(`UPDATE incidents SET ${sets.join(', ')} WHERE id = $2 AND mosque_id = $1 RETURNING id`, params);
      return rows.length > 0;
    },
    async deleteMosque(id) {
      await ensure();
      await q(`DELETE FROM shifts WHERE mosque_id = $1`, [id]);
      await q(`DELETE FROM members WHERE mosque_id = $1`, [id]);
      await q(`DELETE FROM incidents WHERE mosque_id = $1`, [id]);
      await q(`DELETE FROM mosques WHERE id = $1`, [id]);
    },
    async updateSchedule(mosqueId, sched) {
      await ensure();
      await q(`UPDATE mosques SET schedule = $2, updated_at = now() WHERE id = $1`, [mosqueId, JSON.stringify(sched)]);
    },
    async createMember(mosqueId, m, keyHash) {
      await ensure();
      await q(`INSERT INTO members (id, mosque_id, name, role, lessons, certs, member_key_hash, joined_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`, [
        m.id, mosqueId, m.name, m.role, JSON.stringify(m.lessons), JSON.stringify(m.certs), keyHash, m.joinedAt,
      ]);
    },
    async findMemberByKey(hash) {
      await ensure();
      const rows = await q(`SELECT m.*, mo.schedule, mo.profile FROM members m JOIN mosques mo ON mo.id = m.mosque_id WHERE m.member_key_hash = $1`, [hash]);
      const r = rows[0];
      if (!r) return null;
      const entrances = MosqueSchema.shape.entrances.parse(jsonCol(r.profile).entrances);
      return { member: rowToMember(r), mosqueId: String(r.mosque_id), schedule: scheduleFor(jsonCol(r.schedule), entrances) };
    },
    async listMembers(mosqueId) {
      await ensure();
      return (await q(`SELECT * FROM members WHERE mosque_id = $1 ORDER BY joined_at`, [mosqueId])).map(rowToMember);
    },
    async updateMember(mosqueId, id, p) {
      await ensure();
      const rows = await q(
        `UPDATE members SET name = COALESCE($3, name), role = COALESCE($4, role), lessons = COALESCE($5, lessons), certs = COALESCE($6, certs)
         WHERE id = $2 AND mosque_id = $1 RETURNING *`,
        [mosqueId, id, p.name ?? null, p.role ?? null, p.lessons ? JSON.stringify(p.lessons) : null, p.certs ? JSON.stringify(p.certs) : null],
      );
      return rows[0] ? rowToMember(rows[0]) : null;
    },
    async deleteMember(mosqueId, id) {
      await ensure();
      await q(`DELETE FROM shifts WHERE mosque_id = $1 AND member_id = $2`, [mosqueId, id]);
      return (await q(`DELETE FROM members WHERE mosque_id = $1 AND id = $2 RETURNING id`, [mosqueId, id])).length > 0;
    },
    async listShifts(mosqueId, fromDate) {
      await ensure();
      const rows = await q(
        `SELECT s.service_id, s.post, s.member_id, m.name FROM shifts s JOIN members m ON m.id = s.member_id
         WHERE s.mosque_id = $1 AND s.service_id >= $2 ORDER BY s.service_id, s.post`,
        [mosqueId, fromDate],
      );
      return rows.map((r) => ({ serviceId: String(r.service_id), post: String(r.post), memberId: String(r.member_id), memberName: String(r.name) }));
    },
    async claimShift(mosqueId, serviceId, post, memberId) {
      await ensure();
      const mine = await q(`SELECT 1 FROM shifts WHERE mosque_id = $1 AND service_id = $2 AND member_id = $3`, [mosqueId, serviceId, memberId]);
      if (mine.length) return 'busy';
      const rows = await q(
        `INSERT INTO shifts (mosque_id, service_id, post, member_id) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING RETURNING post`,
        [mosqueId, serviceId, post, memberId],
      );
      return rows.length ? 'ok' : 'taken';
    },
    async assignShift(mosqueId, serviceId, post, memberId) {
      await ensure();
      if (memberId) {
        const elsewhere = await q(`SELECT 1 FROM shifts WHERE mosque_id = $1 AND service_id = $2 AND member_id = $3 AND post <> $4`, [mosqueId, serviceId, memberId, post]);
        if (elsewhere.length) return 'busy';
      }
      await q(`DELETE FROM shifts WHERE mosque_id = $1 AND service_id = $2 AND post = $3`, [mosqueId, serviceId, post]);
      if (memberId) await q(`INSERT INTO shifts (mosque_id, service_id, post, member_id) VALUES ($1, $2, $3, $4)`, [mosqueId, serviceId, post, memberId]);
      return 'ok';
    },
    async releaseShift(mosqueId, serviceId, post, memberId) {
      await ensure();
      const rows = memberId
        ? await q(`DELETE FROM shifts WHERE mosque_id = $1 AND service_id = $2 AND post = $3 AND member_id = $4 RETURNING post`, [mosqueId, serviceId, post, memberId])
        : await q(`DELETE FROM shifts WHERE mosque_id = $1 AND service_id = $2 AND post = $3 RETURNING post`, [mosqueId, serviceId, post]);
      return rows.length > 0;
    },
  };
}

export function memoryStore(): Store {
  const mosques = new Map<string, { mosque: Mosque; contacts: Contact[]; schedule: ScheduleSettings; team: string; admin: string; email?: string | null }>();
  const incidents = new Map<string, Incident>();
  const members = new Map<string, { member: Member; mosqueId: string; key: string }>();
  const shifts = new Map<string, { mosqueId: string; serviceId: string; post: string; memberId: string }>();
  const shiftKey = (m: string, s: string, p: string) => JSON.stringify([m, s, p]);
  const find = (pred: (r: { team: string; admin: string }) => boolean): Found | null => {
    for (const r of mosques.values()) if (pred(r)) return { mosque: r.mosque, contacts: r.contacts, schedule: r.schedule };
    return null;
  };
  return {
    async createMosque(m, contacts, team, admin) {
      mosques.set(m.id, { mosque: m, contacts, schedule: scheduleFor(null, m.entrances), team, admin });
    },
    async findByTeamCode(h) {
      return find((r) => r.team === h);
    },
    async findByAdminKey(h) {
      return find((r) => r.admin === h);
    },
    async updateMosque(id, m, contacts) {
      const r = mosques.get(id);
      if (r) mosques.set(id, { ...r, mosque: { ...r.mosque, ...m }, contacts });
    },
    async setAdminEmail(mosqueId, email) {
      const r = mosques.get(mosqueId);
      if (r) mosques.set(mosqueId, { ...r, email });
    },
    async getAdminEmail(mosqueId) {
      return mosques.get(mosqueId)?.email ?? null;
    },
    async addIncident(mosqueId, i) {
      if (incidents.has(i.id)) return { created: false };
      incidents.set(i.id, { ...i, mosqueId, status: 'open' });
      return { created: true };
    },
    async listIncidents(mosqueId, limit = 200) {
      return [...incidents.values()].filter((i) => i.mosqueId === mosqueId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
    },
    async updateIncident(mosqueId, id, patch) {
      const i = incidents.get(id);
      if (!i || i.mosqueId !== mosqueId) return false;
      const { entrance, ...rest } = patch;
      const next: Incident = { ...i, ...rest };
      if (entrance !== undefined) next.entrance = entrance ?? undefined;
      incidents.set(id, next);
      return true;
    },
    async deleteMosque(id) {
      mosques.delete(id);
      for (const [k, i] of incidents) if (i.mosqueId === id) incidents.delete(k);
      for (const [k, m] of members) if (m.mosqueId === id) members.delete(k);
      for (const [k, sh] of shifts) if (sh.mosqueId === id) shifts.delete(k);
    },
    async updateSchedule(mosqueId, sched) {
      const r = mosques.get(mosqueId);
      if (r) mosques.set(mosqueId, { ...r, schedule: sched });
    },
    async createMember(mosqueId, m, key) {
      members.set(m.id, { member: m, mosqueId, key });
    },
    async findMemberByKey(h) {
      for (const r of members.values()) {
        const mo = mosques.get(r.mosqueId);
        if (r.key === h && mo) return { member: r.member, mosqueId: r.mosqueId, schedule: mo.schedule };
      }
      return null;
    },
    async listMembers(mosqueId) {
      return [...members.values()].filter((r) => r.mosqueId === mosqueId).map((r) => r.member);
    },
    async updateMember(mosqueId, id, p) {
      const r = members.get(id);
      if (!r || r.mosqueId !== mosqueId) return null;
      const member = { ...r.member, ...Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) } as Member;
      members.set(id, { ...r, member });
      return member;
    },
    async deleteMember(mosqueId, id) {
      const r = members.get(id);
      if (!r || r.mosqueId !== mosqueId) return false;
      members.delete(id);
      for (const [k, sh] of shifts) if (sh.memberId === id) shifts.delete(k);
      return true;
    },
    async listShifts(mosqueId, fromDate) {
      return [...shifts.values()]
        .filter((sh) => sh.mosqueId === mosqueId && sh.serviceId >= fromDate)
        .sort((a, b) => (a.serviceId + a.post).localeCompare(b.serviceId + b.post))
        .map((sh) => ({ serviceId: sh.serviceId, post: sh.post, memberId: sh.memberId, memberName: members.get(sh.memberId)?.member.name ?? '' }));
    },
    async claimShift(mosqueId, serviceId, post, memberId) {
      if ([...shifts.values()].some((sh) => sh.mosqueId === mosqueId && sh.serviceId === serviceId && sh.memberId === memberId)) return 'busy';
      const k = shiftKey(mosqueId, serviceId, post);
      if (shifts.has(k)) return 'taken';
      shifts.set(k, { mosqueId, serviceId, post, memberId });
      return 'ok';
    },
    async assignShift(mosqueId, serviceId, post, memberId) {
      if (memberId && [...shifts.values()].some((sh) => sh.mosqueId === mosqueId && sh.serviceId === serviceId && sh.memberId === memberId && sh.post !== post)) return 'busy';
      const k = shiftKey(mosqueId, serviceId, post);
      shifts.delete(k);
      if (memberId) shifts.set(k, { mosqueId, serviceId, post, memberId });
      return 'ok';
    },
    async releaseShift(mosqueId, serviceId, post, memberId) {
      const k = shiftKey(mosqueId, serviceId, post);
      const sh = shifts.get(k);
      if (!sh || (memberId && sh.memberId !== memberId)) return false;
      shifts.delete(k);
      return true;
    },
  };
}

let current: Store | null | undefined;

/** The store for this server, or null if production has no database yet. */
export async function getStore(): Promise<Store | null> {
  if (current !== undefined) return current;
  const url = process.env.DATABASE_URL;
  if (url) {
    const { neon } = await import('@neondatabase/serverless');
    const sql = neon(url);
    current = postgresStore((text, params) => sql.query(text, params ?? []) as Promise<Row[]>);
  } else if (process.env.NODE_ENV !== 'production') {
    current = memoryStore();
  } else {
    current = null;
  }
  return current;
}

/** For tests. */
export function setStore(s: Store | null) {
  current = s;
}
