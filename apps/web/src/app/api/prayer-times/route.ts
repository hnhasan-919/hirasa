import { aladhanUrl, parseAladhan, PrayerTimesQuery } from '@/lib/aladhan';

/** GET /api/prayer-times?latitude=..&longitude=..  (or ?address=...)  &method=2&date=DD-MM-YYYY */
export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const query = PrayerTimesQuery.safeParse(params);
  if (!query.success) {
    return Response.json({ error: 'Please send latitude and longitude, or an address. Optional: method, and date as DD-MM-YYYY.' }, { status: 400 });
  }
  try {
    const res = await fetch(aladhanUrl(query.data), { headers: { accept: 'application/json' } });
    if (!res.ok) return Response.json({ error: 'Prayer times service is not available right now.' }, { status: 502 });
    return Response.json(parseAladhan(await res.json()));
  } catch {
    return Response.json({ error: 'Prayer times service is not available right now.' }, { status: 502 });
  }
}
