import { exaConfigured, suggestContacts } from '@/lib/exa';
import { byAdminKey, json, preflight, withStore } from '@/lib/http';

export const OPTIONS = preflight;
export const maxDuration = 60;

/** POST /api/onboarding/suggestions — admin only. Nearby police, hospital, CAIR, fire and FBI, from the masjid's address. */
export async function POST(req: Request) {
  return withStore(async (store) => {
    const found = await byAdminKey(store, req);
    if (!found) return json({ error: 'Only the admin phone can do this.' }, 403);
    if (!exaConfigured()) return json({ error: 'Web search is not set up on the server yet.' }, 503);
    return json({ suggestions: await suggestContacts(found.mosque) });
  });
}

