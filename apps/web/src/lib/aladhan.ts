import { DayTimingsSchema, type DayTimings } from '@hirasa/shared';
import { z } from 'zod';

/** AlAdhan (api.aladhan.com) — free prayer times + Hijri dates by address. */
export const PrayerTimesQuery = z
  .object({
  /** Preferred: the mosque's coordinates (saved once at onboarding). No geocoding needed. */
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  /** Fallback: a street address, geocoded by AlAdhan. */
  address: z.string().trim().min(3).max(200).optional(),
  /** AlAdhan calculation method id, e.g. 2 = ISNA (common in North America). */
  method: z.coerce.number().int().min(0).max(23).default(2),
  /** DD-MM-YYYY. Defaults to today. */
  date: z
    .string()
    .regex(/^\d{2}-\d{2}-\d{4}$/)
    .optional(),
  })
  .refine((q) => (q.latitude !== undefined && q.longitude !== undefined) || q.address, {
    message: 'Send latitude and longitude, or an address.',
  });
export type PrayerTimesQuery = z.infer<typeof PrayerTimesQuery>;

export function todayDDMMYYYY(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getUTCDate())}-${pad(d.getUTCMonth() + 1)}-${d.getUTCFullYear()}`;
}

export function aladhanUrl(q: PrayerTimesQuery, now = new Date()) {
  const date = q.date ?? todayDDMMYYYY(now);
  const byCoords = q.latitude !== undefined && q.longitude !== undefined;
  const url = new URL(`https://api.aladhan.com/v1/${byCoords ? 'timings' : 'timingsByAddress'}/${date}`);
  if (byCoords) {
    url.searchParams.set('latitude', String(q.latitude));
    url.searchParams.set('longitude', String(q.longitude));
  } else {
    url.searchParams.set('address', q.address!);
  }
  url.searchParams.set('method', String(q.method));
  return url.toString();
}

const AladhanResponse = z.object({
  data: z.object({
    timings: z.record(z.string(), z.string()),
    date: z.object({
      gregorian: z.object({ date: z.string() }),
      hijri: z.object({ date: z.string(), month: z.object({ number: z.number(), en: z.string() }), year: z.string() }),
    }),
  }),
});

export function parseAladhan(json: unknown) {
  const { data } = AladhanResponse.parse(json);
  const pick = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;
  return {
    gregorian: data.date.gregorian.date,
    hijri: { date: data.date.hijri.date, month: data.date.hijri.month.number, monthName: data.date.hijri.month.en, year: data.date.hijri.year },
    isRamadan: data.date.hijri.month.number === 9,
    timings: Object.fromEntries(pick.map((k) => [k.toLowerCase(), data.timings[k]])),
  };
}

/** A week (or up to 14 days) of prayer times with Hijri dates, for building the schedule. */
export const CalendarQuery = z
  .object({
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    address: z.string().trim().min(3).max(200).optional(),
    method: z.coerce.number().int().min(0).max(23).default(2),
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    days: z.coerce.number().int().min(1).max(14).default(7),
  })
  .refine((q) => (q.latitude !== undefined && q.longitude !== undefined) || q.address, {
    message: 'Send latitude and longitude, or an address.',
  });
export type CalendarQuery = z.infer<typeof CalendarQuery>;

/** The AlAdhan month calendars that cover the range (one or two months). */
export function calendarUrls(q: CalendarQuery): string[] {
  const start = new Date(`${q.from}T12:00:00Z`);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + q.days - 1);
  const months = new Set([`${start.getUTCFullYear()}/${start.getUTCMonth() + 1}`, `${end.getUTCFullYear()}/${end.getUTCMonth() + 1}`]);
  const byCoords = q.latitude !== undefined && q.longitude !== undefined;
  return [...months].map((ym) => {
    const url = new URL(`https://api.aladhan.com/v1/${byCoords ? 'calendar' : 'calendarByAddress'}/${ym}`);
    if (byCoords) {
      url.searchParams.set('latitude', String(q.latitude));
      url.searchParams.set('longitude', String(q.longitude));
    } else url.searchParams.set('address', q.address!);
    url.searchParams.set('method', String(q.method));
    return url.toString();
  });
}

const CalendarDay = z.object({
  timings: z.record(z.string(), z.string()),
  date: z.object({
    gregorian: z.object({ date: z.string() }), // DD-MM-YYYY
    hijri: z.object({ day: z.coerce.number(), month: z.object({ number: z.number() }) }),
  }),
});
const CalendarResponse = z.object({ data: z.array(CalendarDay) });

const hhmm = (t: string | undefined) => (/^(\d{2}:\d{2})/.exec(t ?? '') ?? [])[1] ?? '';

/** AlAdhan month calendar → Hirasa DayTimings (YYYY-MM-DD, times as HH:MM without the time zone label). */
export function parseCalendar(json: unknown): DayTimings[] {
  return CalendarResponse.parse(json).data.map((d) => {
    const [dd, mm, yyyy] = d.date.gregorian.date.split('-');
    return DayTimingsSchema.parse({
      date: `${yyyy}-${mm}-${dd}`,
      hijriDay: d.date.hijri.day,
      hijriMonth: d.date.hijri.month.number,
      timings: { fajr: hhmm(d.timings.Fajr), dhuhr: hhmm(d.timings.Dhuhr), asr: hhmm(d.timings.Asr), maghrib: hhmm(d.timings.Maghrib), isha: hhmm(d.timings.Isha) },
    });
  });
}

/** Keeps only the requested days, in order. */
export function pickDays(all: DayTimings[], from: string, days: number): DayTimings[] {
  return all.filter((d) => d.date >= from).sort((a, b) => a.date.localeCompare(b.date)).slice(0, days);
}
