import { calendarUrls, CalendarQuery, parseCalendar, pickDays } from '@/lib/aladhan';
import { json, preflight } from '@/lib/http';

export const OPTIONS = preflight;

/** GET /api/prayer-calendar?latitude=..&longitude=.. (or ?address=..) &method=2&from=YYYY-MM-DD&days=7 */
export async function GET(request: Request) {
  const query = CalendarQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success) return json({ error: 'Send latitude and longitude (or an address), and from=YYYY-MM-DD.' }, 400);
  try {
    const months = await Promise.all(
      calendarUrls(query.data).map(async (url) => {
        const res = await fetch(url, { headers: { accept: 'application/json' } });
        if (!res.ok) throw new Error(`AlAdhan ${res.status}`);
        return parseCalendar(await res.json());
      }),
    );
    return json({ days: pickDays(months.flat(), query.data.from, query.data.days) });
  } catch (e) {
    console.error(e);
    return json({ error: 'Prayer times service is not available right now.' }, 502);
  }
}
