import { cleanWebsite } from '@hirasa/shared';
import { z } from 'zod';
import { exaConfigured, readPrayerTimes } from '@/lib/exa';
import { byAdminKey, json, preflight, readJson, withStore } from '@/lib/http';

export const OPTIONS = preflight;

/** POST /api/onboarding/prayer-times {url} — admin only. Reads prayer times from the masjid's website. */
export async function POST(req: Request) {
  const body = z.object({ url: z.string().max(300) }).safeParse(await readJson(req));
  const url = body.success ? cleanWebsite(body.data.url) : null;
  if (!url) return json({ error: 'Please paste a full web address, like example.org.' }, 400);
  return withStore(async (store) => {
    if (!(await byAdminKey(store, req))) return json({ error: 'Only the admin phone can do this.' }, 403);
    if (!exaConfigured()) return json({ error: 'Web search is not set up on the server yet.' }, 503);
    try {
      return json(await readPrayerTimes(url));
    } catch {
      return json({ error: "We couldn't read that website." }, 502);
    }
  });
}
