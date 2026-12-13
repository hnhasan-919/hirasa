import { z } from 'zod';

/**
 * Schedule and posts.
 * Services (prayers and events) come from AlAdhan prayer times plus the Hijri calendar.
 * Each service has a risk level; the risk level sets how many posts need a volunteer.
 */

export const RiskSchema = z.enum(['low', 'medium', 'high']);
export type Risk = z.infer<typeof RiskSchema>;
export const RISKS = RiskSchema.options;

/** How many posts each risk level needs filled (never more than the masjid has). */
export const POSTS_FOR_RISK: Record<Risk, number> = { low: 1, medium: 2, high: 4 };

export const ServiceKindSchema = z.enum(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'jumuah', 'iftar', 'tarawih', 'qadr', 'eidFitr', 'eidAdha', 'custom']);
export type ServiceKind = z.infer<typeof ServiceKindSchema>;
/** Kinds Hirasa creates by itself, in the order the admin sees them in settings. */
export const AUTO_KINDS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'jumuah', 'iftar', 'tarawih', 'qadr', 'eidFitr', 'eidAdha'] as const;
export type AutoKind = (typeof AUTO_KINDS)[number];

/** "off" means: don't put this service on the schedule. */
export const KindRiskSchema = z.enum(['off', 'low', 'medium', 'high']);
export type KindRisk = z.infer<typeof KindRiskSchema>;

/** Spec defaults: Jumu'ah, Tarawih, Laylat al-Qadr and Eid are high. */
export const DEFAULT_KIND_RISK: Record<AutoKind, KindRisk> = {
  fajr: 'low',
  dhuhr: 'low',
  asr: 'low',
  maghrib: 'medium',
  isha: 'medium',
  jumuah: 'high',
  iftar: 'medium',
  tarawih: 'high',
  qadr: 'high',
  eidFitr: 'high',
  eidAdha: 'high',
};

export const DEFAULT_POSTS = ['Main entrance', 'Side entrance', 'Parking lot', "Women's entrance", 'Floater'];

/** Until the admin edits them, a masjid's posts are its entrances plus a floater. */
export function defaultPostsFor(entrances: string[]): string[] {
  return [...new Set([...entrances, 'Floater'])].slice(0, 12);
}

/** The saved settings, or the defaults for this masjid if nothing was saved yet. */
export function scheduleFor(saved: unknown, entrances: string[]): ScheduleSettings {
  const obj = saved && typeof saved === 'object' ? (saved as Record<string, unknown>) : {};
  return ScheduleSettingsSchema.parse({ posts: defaultPostsFor(entrances), ...obj });
}

const HHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const YMD = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const CustomEventSchema = z.object({
  id: z.string().regex(/^ev-[a-z0-9-]{2,40}$/),
  title: z.string().trim().min(1).max(80),
  date: YMD,
  time: HHMM,
  risk: RiskSchema,
});
export type CustomEvent = z.infer<typeof CustomEventSchema>;

export const ScheduleSettingsSchema = z.object({
  /** AlAdhan calculation method. 2 = ISNA, common in North America. */
  method: z.number().int().min(0).max(23).default(2),
  posts: z.array(z.string().trim().min(1).max(60)).min(1).max(12).default(DEFAULT_POSTS),
  kindRisk: z.record(z.string(), KindRiskSchema).default({}),
  /** Risk changed for one service only, by service id. */
  overrides: z.record(z.string(), RiskSchema).default({}),
  events: z.array(CustomEventSchema).max(100).default([]),
  /** Many masjids hold Jumu'ah at a fixed time. Empty = use the Dhuhr time. */
  jumuahTime: HHMM.optional(),
  /** The masjid's own congregation (iqamah) times, when they're fixed. Empty = use the calculated times. */
  iqamah: z
    .object({ fajr: HHMM.optional(), dhuhr: HHMM.optional(), asr: HHMM.optional(), maghrib: HHMM.optional(), isha: HHMM.optional() })
    .default({}),
  /** Eid prayer time isn't in the prayer-time data, so the admin sets it. */
  eidTime: HHMM.default('08:00'),
  /** The short note volunteers see on Today. */
  briefing: z.string().trim().max(500).default(''),
});
export type ScheduleSettings = z.infer<typeof ScheduleSettingsSchema>;
export const DEFAULT_SCHEDULE: ScheduleSettings = ScheduleSettingsSchema.parse({});

/** Common AlAdhan calculation methods, by id. */
export const CALC_METHODS = [
  { id: 2, name: 'ISNA (North America)' },
  { id: 3, name: 'Muslim World League' },
  { id: 4, name: 'Umm al-Qura, Makkah' },
  { id: 5, name: 'Egyptian General Authority' },
  { id: 1, name: 'University of Islamic Sciences, Karachi' },
  { id: 15, name: 'Moonsighting Committee' },
] as const;

/** One day of prayer times with its Hijri date. Times are the masjid's local time, HH:MM. */
export const DayTimingsSchema = z.object({
  date: YMD,
  hijriDay: z.number().int().min(1).max(30),
  hijriMonth: z.number().int().min(1).max(12),
  timings: z.object({ fajr: HHMM, dhuhr: HHMM, asr: HHMM, maghrib: HHMM, isha: HHMM }),
});
export type DayTimings = z.infer<typeof DayTimingsSchema>;

export type Service = {
  /** "YYYY-MM-DD:kind" (or "YYYY-MM-DD:ev-…" for custom events). Shifts point at this. */
  id: string;
  kind: ServiceKind;
  date: string;
  time: string;
  /** Custom events only. */
  title?: string;
  /** Tarawih / Laylat al-Qadr: which night of Ramadan. */
  night?: number;
  risk: Risk;
  postsRequired: number;
};

export const SERVICE_ID = /^\d{4}-\d{2}-\d{2}:(?:[a-zA-Z]{3,10}|ev-[a-z0-9-]{2,40})$/;

const RAMADAN = 9;
const SHAWWAL = 10;
const DHUL_HIJJAH = 12;

/** Builds the services for the given days. Pure: same input, same output. */
export function buildServices(days: DayTimings[], settings: ScheduleSettings): Service[] {
  const out: Service[] = [];
  const postsCount = settings.posts.length;
  const add = (date: string, kind: ServiceKind, time: string, extra: Partial<Service> = {}, baseRisk?: Risk) => {
    const id = extra.id ?? `${date}:${kind}`;
    const kindRisk = baseRisk ?? riskFor(kind as AutoKind, settings);
    if (!kindRisk) return;
    const risk = settings.overrides[id] ?? kindRisk;
    out.push({ id, kind, date, time, risk, postsRequired: Math.min(POSTS_FOR_RISK[risk], postsCount), ...extra });
  };

  days.forEach((day, i) => {
    const { date } = day;
    const tm = { ...day.timings, ...settings.iqamah };
    const friday = new Date(`${date}T12:00:00Z`).getUTCDay() === 5;
    const inRamadan = day.hijriMonth === RAMADAN;

    if (day.hijriMonth === SHAWWAL && day.hijriDay === 1) add(date, 'eidFitr', settings.eidTime);
    if (day.hijriMonth === DHUL_HIJJAH && day.hijriDay === 10) add(date, 'eidAdha', settings.eidTime);
    add(date, 'fajr', tm.fajr);
    if (friday) add(date, 'jumuah', settings.jumuahTime ?? tm.dhuhr);
    else add(date, 'dhuhr', tm.dhuhr);
    add(date, 'asr', tm.asr);
    add(date, inRamadan ? 'iftar' : 'maghrib', tm.maghrib);
    add(date, 'isha', tm.isha);

    // Tarawih is prayed the evening BEFORE each day of Ramadan, so look at tomorrow's Hijri date.
    const night = ramadanNightTonight(day, days[i + 1]);
    if (night) {
      const qadr = night >= 21;
      add(date, qadr ? 'qadr' : 'tarawih', tm.isha, { night });
    }
  });

  for (const ev of settings.events) {
    if (days.some((d) => d.date === ev.date)) add(ev.date, 'custom', ev.time, { id: `${ev.date}:${ev.id}`, title: ev.title }, ev.risk);
  }
  return out.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

function riskFor(kind: AutoKind, s: ScheduleSettings): Risk | null {
  const r = (s.kindRisk[kind] as KindRisk | undefined) ?? DEFAULT_KIND_RISK[kind];
  return r === 'off' ? null : r;
}

/** Which night of Ramadan starts this evening, if any (1–30). */
export function ramadanNightTonight(today: DayTimings, tomorrow?: DayTimings): number | null {
  if (tomorrow) return tomorrow.hijriMonth === RAMADAN ? tomorrow.hijriDay : null;
  // Last day we know about: guess from today (nights 2–29).
  return today.hijriMonth === RAMADAN && today.hijriDay < 29 ? today.hijriDay + 1 : null;
}

export const ShiftSchema = z.object({
  serviceId: z.string().regex(SERVICE_ID),
  post: z.string().trim().min(1).max(60),
  memberId: z.string(),
  memberName: z.string(),
});
export type Shift = z.infer<typeof ShiftSchema>;

export type Coverage = { filled: number; required: number; open: string[]; byPost: Record<string, Shift | undefined> };

/** Which of a service's posts are filled. The first `postsRequired` posts are the ones that count. */
export function coverage(service: Service, posts: string[], shifts: Shift[]): Coverage {
  const needed = posts.slice(0, service.postsRequired);
  const byPost: Record<string, Shift | undefined> = {};
  for (const s of shifts) if (s.serviceId === service.id) byPost[s.post] = s;
  const open = needed.filter((p) => !byPost[p]);
  return { filled: needed.length - open.length, required: needed.length, open, byPost };
}

/** Service start as a local Date (the phone is assumed to be in the masjid's time zone). */
export function serviceStart(s: Pick<Service, 'date' | 'time'>): Date {
  const [y, m, d] = s.date.split('-').map(Number);
  const [hh, mm] = s.time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
}

/** YYYY-MM-DD in local time. */
export function localYMD(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * FICTIONAL sample week for the demo masjid: fixed prayer times, set during the last ten nights of Ramadan
 * so the demo shows Tarawih and Laylat al-Qadr. Labelled "Sample data" in the app.
 */
export function sampleDays(from = new Date(), count = 7): DayTimings[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    return {
      date: localYMD(d),
      hijriMonth: RAMADAN,
      hijriDay: 20 + i, // tonight = night 21
      timings: { fajr: '05:40', dhuhr: '12:20', asr: '15:15', maghrib: '17:45', isha: '19:05' },
    };
  });
}
