import { z } from 'zod';

/** AlAdhan (api.aladhan.com) — free prayer times + Hijri dates by address. */
export const PrayerTimesQuery = z.object({
  address: z.string().trim().min(3).max(200),
  /** AlAdhan calculation method id, e.g. 2 = ISNA (common in North America). */
  method: z.coerce.number().int().min(0).max(23).default(2),
  /** DD-MM-YYYY. Defaults to today. */
  date: z
    .string()
    .regex(/^\d{2}-\d{2}-\d{4}$/)
    .optional(),
});
export type PrayerTimesQuery = z.infer<typeof PrayerTimesQuery>;

export function todayDDMMYYYY(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getUTCDate())}-${pad(d.getUTCMonth() + 1)}-${d.getUTCFullYear()}`;
}

export function aladhanUrl(q: PrayerTimesQuery, now = new Date()) {
  const date = q.date ?? todayDDMMYYYY(now);
  const url = new URL(`https://api.aladhan.com/v1/timingsByAddress/${date}`);
  url.searchParams.set('address', q.address);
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
