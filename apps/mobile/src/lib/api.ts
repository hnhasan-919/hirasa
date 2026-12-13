import { ContactSchema, IncidentSchema, MosqueSchema, type Contact, type Incident, type IncidentStatus, type IncidentUpload, type Mosque, type MosqueInput } from '@hirasa/shared';
import { z } from 'zod';

/** The Hirasa web server. Set EXPO_PUBLIC_API_URL to point at a local server while developing. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://hirasa.vercel.app').replace(/\/$/, '');

/**
 * Why a call didn't work, in terms the app can explain calmly:
 *  offline  — no connection; data stays on the phone and sends later
 *  notSetUp — the server has no database yet
 *  denied   — wrong team code or admin key
 *  invalid  — the server refused the data
 */
export type Fail = 'offline' | 'notSetUp' | 'denied' | 'invalid' | 'server';
export type Result<T> = { ok: true; data: T } | { ok: false; reason: Fail };

export type Auth = { teamCode?: string; adminKey?: string };

async function call<T>(path: string, init: { method?: string; body?: unknown; auth?: Auth }, parse: (j: unknown) => T): Promise<Result<T>> {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (init.body !== undefined) headers['content-type'] = 'application/json';
  if (init.auth?.adminKey) headers['x-admin-key'] = init.auth.adminKey;
  if (init.auth?.teamCode) headers['x-team-code'] = init.auth.teamCode;
  let res: Response;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    res = await fetch(`${API_URL}${path}`, { method: init.method ?? 'GET', headers, body: init.body === undefined ? undefined : JSON.stringify(init.body), signal: ctrl.signal });
    clearTimeout(timer);
  } catch {
    return { ok: false, reason: 'offline' };
  }
  if (res.status === 503) return { ok: false, reason: 'notSetUp' };
  if (res.status === 403 || res.status === 404) return { ok: false, reason: 'denied' };
  if (res.status === 400) return { ok: false, reason: 'invalid' };
  if (!res.ok) return { ok: false, reason: 'server' };
  try {
    return { ok: true, data: parse(await res.json()) };
  } catch {
    return { ok: false, reason: 'server' };
  }
}

const TeamResponse = z.object({ mosque: MosqueSchema, contacts: z.array(ContactSchema) });

export const api = {
  registerMosque: (mosque: MosqueInput, contacts: Contact[]) =>
    call('/api/mosques', { method: 'POST', body: { mosque, contacts } }, (j) =>
      z.object({ mosque: MosqueSchema, teamCode: z.string(), adminKey: z.string() }).parse(j),
    ),
  updateMosque: (auth: Auth, mosque: MosqueInput, contacts: Contact[]) =>
    call('/api/mosques', { method: 'PUT', auth, body: { mosque, contacts } }, () => true as const),
  joinTeam: (teamCode: string) => call('/api/team', { auth: { teamCode } }, (j) => TeamResponse.parse(j)),
  deleteMosque: (auth: Auth) => call('/api/mosques', { method: 'DELETE', auth }, () => true as const),
  uploadIncident: (auth: Auth, incident: IncidentUpload) => call('/api/incidents', { method: 'POST', auth, body: incident }, () => true as const),
  listIncidents: (auth: Auth) => call('/api/incidents', { auth }, (j) => z.object({ incidents: z.array(IncidentSchema) }).parse(j).incidents),
  setIncidentStatus: (auth: Auth, id: string, status: IncidentStatus) =>
    call(`/api/incidents/${encodeURIComponent(id)}`, { method: 'PATCH', auth, body: { status } }, () => true as const),
  prayerTimes: (latitude: number, longitude: number) =>
    call(`/api/prayer-times?latitude=${latitude}&longitude=${longitude}`, {}, (j) =>
      z.object({ timings: z.record(z.string(), z.string()), hijri: z.unknown().optional(), isRamadan: z.boolean().optional() }).parse(j),
    ),
};

export type { Incident, Mosque };
