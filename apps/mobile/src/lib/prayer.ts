export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type Prayer = (typeof PRAYERS)[number];

/** "13:05" or "13:05 (CST)" → minutes after midnight. */
export function toMinutes(t: string | undefined): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(t ?? '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** The next prayer after `now`, or null once Isha has passed. */
export function nextPrayer(timings: Record<string, string>, now: Date): Prayer | null {
  const mins = now.getHours() * 60 + now.getMinutes();
  for (const p of PRAYERS) {
    const t = toMinutes(timings[p]);
    if (t != null && t > mins) return p;
  }
  return null;
}
