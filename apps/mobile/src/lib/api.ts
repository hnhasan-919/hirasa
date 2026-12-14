import {
  ContactDetailsSchema,
  ContactSchema,
  SuggestionSchema,
  WebsiteTimesSchema,
  type Suggestion,
  DayTimingsSchema,
  IncidentSchema,
  MemberSchema,
  MosqueSchema,
  ScheduleSettingsSchema,
  ShiftSchema,
  type Cert,
  type Contact,
  type Incident,
  type IncidentPatch,
  type IncidentUpload,
  type LessonId,
  type MemberRole,
  type Mosque,
  type MosqueInput,
  type ScheduleSettings,
} from '@hirasa/shared';
import { z } from 'zod';

/** The Hirasa web server. Set EXPO_PUBLIC_API_URL to point at a local server while developing. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://hirasa.vercel.app').replace(/\/$/, '');

/**
 * Why a call didn't work, in terms the app can explain calmly:
 *  offline  — no connection; data stays on the phone and sends later
 *  notSetUp — the server has no database yet
 *  denied   — wrong team code or admin key
 *  invalid  — the server refused the data
 *  conflict — someone else got there first (e.g. took the same post)
 */
export type Fail = 'offline' | 'notSetUp' | 'denied' | 'invalid' | 'conflict' | 'server';
export type Result<T> = { ok: true; data: T } | { ok: false; reason: Fail };

export type Auth = { teamCode?: string; adminKey?: string; memberKey?: string };

async function call<T>(path: string, init: { method?: string; body?: unknown; auth?: Auth; timeoutMs?: number }, parse: (j: unknown) => T): Promise<Result<T>> {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (init.body !== undefined) headers['content-type'] = 'application/json';
  if (init.auth?.adminKey) headers['x-admin-key'] = init.auth.adminKey;
  if (init.auth?.teamCode) headers['x-team-code'] = init.auth.teamCode;
  if (init.auth?.memberKey) headers['x-member-key'] = init.auth.memberKey;
  let res: Response;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), init.timeoutMs ?? 12000);
    res = await fetch(`${API_URL}${path}`, { method: init.method ?? 'GET', headers, body: init.body === undefined ? undefined : JSON.stringify(init.body), signal: ctrl.signal });
    clearTimeout(timer);
  } catch {
    return { ok: false, reason: 'offline' };
  }
  if (res.status === 503) return { ok: false, reason: 'notSetUp' };
  if (res.status === 403 || res.status === 404) return { ok: false, reason: 'denied' };
  if (res.status === 400) return { ok: false, reason: 'invalid' };
  if (res.status === 409) return { ok: false, reason: 'conflict' };
  if (!res.ok) return { ok: false, reason: 'server' };
  try {
    return { ok: true, data: parse(await res.json()) };
  } catch {
    return { ok: false, reason: 'server' };
  }
}

const TeamResponse = z.object({ mosque: MosqueSchema, contacts: z.array(ContactSchema), schedule: ScheduleSettingsSchema.default(ScheduleSettingsSchema.parse({})) });
const ok = () => true as const;

export const api = {
  /** Setup: read prayer times from the masjid's website (admin only). */
  websiteTimes: (auth: Auth, url: string) =>
    call('/api/onboarding/prayer-times', { method: 'POST', auth, body: { url }, timeoutMs: 40000 }, (j) => WebsiteTimesSchema.parse(j)),
  /** Setup: nearby police, hospital, CAIR, fire and FBI (admin only). */
  suggestContacts: (auth: Auth) =>
    call('/api/onboarding/suggestions', { method: 'POST', auth, body: {}, timeoutMs: 60000 }, (j) => z.object({ suggestions: z.array(SuggestionSchema) }).parse(j).suggestions),
  /** Setup: phone, address and website for the suggestions the admin confirmed. */
  contactDetails: (auth: Auth, items: Suggestion[]) =>
    call('/api/onboarding/contact-details', { method: 'POST', auth, body: { items }, timeoutMs: 60000 }, (j) => z.object({ details: z.array(ContactDetailsSchema) }).parse(j).details),
  registerMosque: (mosque: MosqueInput, contacts: Contact[], adminEmail?: string) =>
    call('/api/mosques', { method: 'POST', body: { mosque, contacts, adminEmail } }, (j) =>
      z.object({ mosque: MosqueSchema, teamCode: z.string(), adminKey: z.string() }).parse(j),
    ),
  updateMosque: (auth: Auth, mosque: MosqueInput, contacts: Contact[], adminEmail?: string) =>
    call('/api/mosques', { method: 'PUT', auth, body: { mosque, contacts, adminEmail } }, () => true as const),
  /** The server sends it to the admin email saved at setup — never to an address from the phone. */
  emailIncident: (auth: Auth, id: string, report: { pdf: string; subject: string; text: string }) =>
    call(`/api/incidents/${encodeURIComponent(id)}/email`, { method: 'POST', auth, body: report, timeoutMs: 30000 }, (j) =>
      z.object({ sent: z.boolean(), reason: z.enum(['noEmail', 'emailNotSetUp']).optional() }).parse(j),
    ),
  joinTeam: (teamCode: string) => call('/api/team', { auth: { teamCode } }, (j) => TeamResponse.parse(j)),
  deleteMosque: (auth: Auth) => call('/api/mosques', { method: 'DELETE', auth }, () => true as const),
  uploadIncident: (auth: Auth, incident: IncidentUpload) => call('/api/incidents', { method: 'POST', auth, body: incident }, () => true as const),
  listIncidents: (auth: Auth) => call('/api/incidents', { auth }, (j) => z.object({ incidents: z.array(IncidentSchema) }).parse(j).incidents),
  updateIncident: (auth: Auth, id: string, patch: IncidentPatch) =>
    call(`/api/incidents/${encodeURIComponent(id)}`, { method: 'PATCH', auth, body: patch }, () => true as const),
  addMember: (teamCode: string, name: string) =>
    call('/api/members', { method: 'POST', auth: { teamCode }, body: { name } }, (j) => z.object({ member: MemberSchema, memberKey: z.string() }).parse(j)),
  listMembers: (auth: Auth) => call('/api/members', { auth }, (j) => z.object({ members: z.array(MemberSchema) }).parse(j).members),
  updateMember: (auth: Auth, id: string, patch: { name?: string; lessons?: LessonId[]; role?: MemberRole; certs?: Cert[] }) =>
    call(`/api/members/${encodeURIComponent(id)}`, { method: 'PATCH', auth, body: patch }, (j) => z.object({ member: MemberSchema }).parse(j).member),
  removeMember: (auth: Auth, id: string) => call(`/api/members/${encodeURIComponent(id)}`, { method: 'DELETE', auth }, ok),
  saveSchedule: (auth: Auth, settings: ScheduleSettings) => call('/api/schedule', { method: 'PUT', auth, body: settings }, ok),
  listShifts: (auth: Auth, from: string) => call(`/api/shifts?from=${from}`, { auth }, (j) => z.object({ shifts: z.array(ShiftSchema) }).parse(j).shifts),
  claimShift: (auth: Auth, serviceId: string, post: string) => call('/api/shifts', { method: 'POST', auth, body: { serviceId, post } }, ok),
  assignShift: (auth: Auth, serviceId: string, post: string, memberId: string | null) =>
    call('/api/shifts', { method: 'POST', auth, body: { serviceId, post, memberId } }, ok),
  releaseShift: (auth: Auth, serviceId: string, post: string) => call('/api/shifts', { method: 'DELETE', auth, body: { serviceId, post } }, ok),
  prayerCalendar: (where: { latitude: number; longitude: number } | { address: string }, method: number, from: string, days = 7) => {
    const q = new URLSearchParams({ method: String(method), from, days: String(days) });
    if ('address' in where) q.set('address', where.address);
    else {
      q.set('latitude', String(where.latitude));
      q.set('longitude', String(where.longitude));
    }
    return call(`/api/prayer-calendar?${q}`, {}, (j) => z.object({ days: z.array(DayTimingsSchema) }).parse(j).days);
  },
  prayerTimes: (latitude: number, longitude: number) =>
    call(`/api/prayer-times?latitude=${latitude}&longitude=${longitude}`, {}, (j) =>
      z.object({ timings: z.record(z.string(), z.string()), hijri: z.unknown().optional(), isRamadan: z.boolean().optional() }).parse(j),
    ),
};

export type { Incident, Mosque };
