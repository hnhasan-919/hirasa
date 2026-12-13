import { SuggestionSchema } from '@hirasa/shared';
import { z } from 'zod';
import { contactDetails, exaConfigured } from '@/lib/exa';
import { byAdminKey, json, preflight, readJson, withStore } from '@/lib/http';

export const OPTIONS = preflight;
export const maxDuration = 60;

/** POST /api/onboarding/contact-details {items} — admin only. Phone, address and website for confirmed suggestions. */
export async function POST(req: Request) {
  const body = z.object({ items: z.array(SuggestionSchema).min(1).max(8) }).safeParse(await readJson(req));
  if (!body.success) return json({ error: 'Pick at least one contact.' }, 400);
  return withStore(async (store) => {
    if (!(await byAdminKey(store, req))) return json({ error: 'Only the admin phone can do this.' }, 403);
    if (!exaConfigured()) return json({ error: 'Web search is not set up on the server yet.' }, 503);
    return json({ details: await contactDetails(body.data.items) });
  });
}
