import { ContactSchema, IncidentSchema, MosqueSchema, type Contact, type Incident, type IncidentStatus, type IncidentUpload, type Mosque, type MosqueInput } from '@hirasa/shared';
import { z } from 'zod';

/**
 * Where Hirasa keeps shared team data. Two versions:
 *  - Postgres (Neon) in production, when DATABASE_URL is set
 *  - in memory for tests and local development
 * Secrets arrive already hashed; the store never sees a raw team code or admin key.
 */
export interface Store {
  createMosque(m: Mosque, contacts: Contact[], teamCodeHash: string, adminKeyHash: string): Promise<void>;
  findByTeamCode(hash: string): Promise<{ mosque: Mosque; contacts: Contact[] } | null>;
  findByAdminKey(hash: string): Promise<{ mosque: Mosque; contacts: Contact[] } | null>;
  updateMosque(id: string, m: MosqueInput, contacts: Contact[]): Promise<void>;
  /** Same id twice is ignored, so a phone can safely retry after a bad connection. */
  addIncident(mosqueId: string, i: IncidentUpload): Promise<{ created: boolean }>;
  listIncidents(mosqueId: string, limit?: number): Promise<Incident[]>;
  setIncidentStatus(mosqueId: string, id: string, status: IncidentStatus): Promise<boolean>;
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
];

const ContactList = z.array(ContactSchema);

function rowToMosque(r: Row): { mosque: Mosque; contacts: Contact[] } {
  const profile = typeof r.profile === 'string' ? JSON.parse(r.profile) : r.profile;
  const contacts = typeof r.contacts === 'string' ? JSON.parse(r.contacts) : r.contacts;
  return { mosque: MosqueSchema.parse({ ...profile, id: r.id }), contacts: ContactList.parse(contacts) };
}

function rowToIncident(r: Row): Incident {
  const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());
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
      const rows = await q(`SELECT id, profile, contacts FROM mosques WHERE team_code_hash = $1`, [hash]);
      return rows[0] ? rowToMosque(rows[0]) : null;
    },
    async findByAdminKey(hash) {
      await ensure();
      const rows = await q(`SELECT id, profile, contacts FROM mosques WHERE admin_key_hash = $1`, [hash]);
      return rows[0] ? rowToMosque(rows[0]) : null;
    },
    async updateMosque(id, m, contacts) {
      await ensure();
      await q(`UPDATE mosques SET profile = $2, contacts = $3, updated_at = now() WHERE id = $1`, [id, JSON.stringify(m), JSON.stringify(contacts)]);
    },
    async addIncident(mosqueId, i) {
      await ensure();
      const rows = await q(
        `INSERT INTO incidents (id, mosque_id, type, source, report_kind, channel, description, entrance, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING RETURNING id`,
        [i.id, mosqueId, i.type, i.source, i.reportKind ?? null, i.channel ?? null, i.description, i.entrance ?? null, i.createdAt],
      );
      return { created: rows.length > 0 };
    },
    async listIncidents(mosqueId, limit = 200) {
      await ensure();
      const rows = await q(`SELECT * FROM incidents WHERE mosque_id = $1 ORDER BY created_at DESC LIMIT $2`, [mosqueId, limit]);
      return rows.map(rowToIncident);
    },
    async setIncidentStatus(mosqueId, id, status) {
      await ensure();
      const rows = await q(`UPDATE incidents SET status = $3 WHERE id = $2 AND mosque_id = $1 RETURNING id`, [mosqueId, id, status]);
      return rows.length > 0;
    },
    async deleteMosque(id) {
      await ensure();
      await q(`DELETE FROM incidents WHERE mosque_id = $1`, [id]);
      await q(`DELETE FROM mosques WHERE id = $1`, [id]);
    },
  };
}

export function memoryStore(): Store {
  const mosques = new Map<string, { mosque: Mosque; contacts: Contact[]; team: string; admin: string }>();
  const incidents = new Map<string, Incident>();
  const find = (pred: (r: { team: string; admin: string }) => boolean) => {
    for (const r of mosques.values()) if (pred(r)) return { mosque: r.mosque, contacts: r.contacts };
    return null;
  };
  return {
    async createMosque(m, contacts, team, admin) {
      mosques.set(m.id, { mosque: m, contacts, team, admin });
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
    async addIncident(mosqueId, i) {
      if (incidents.has(i.id)) return { created: false };
      incidents.set(i.id, { ...i, mosqueId, status: 'open' });
      return { created: true };
    },
    async listIncidents(mosqueId, limit = 200) {
      return [...incidents.values()].filter((i) => i.mosqueId === mosqueId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
    },
    async setIncidentStatus(mosqueId, id, status) {
      const i = incidents.get(id);
      if (!i || i.mosqueId !== mosqueId) return false;
      incidents.set(id, { ...i, status });
      return true;
    },
    async deleteMosque(id) {
      mosques.delete(id);
      for (const [k, i] of incidents) if (i.mosqueId === id) incidents.delete(k);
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
