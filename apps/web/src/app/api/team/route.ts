import { byTeamCode, json, preflight, withStore } from '@/lib/http';

export const OPTIONS = preflight;

/** GET /api/team (header x-team-code) — a volunteer joins: returns masjid details and contacts. */
export async function GET(req: Request) {
  return withStore(async (store) => {
    const found = await byTeamCode(store, req);
    if (!found) return json({ error: "That team code didn't match. Check it with your admin." }, 404);
    return json(found);
  });
}
