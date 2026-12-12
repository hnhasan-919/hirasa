import { IncidentUploadSchema } from '@hirasa/shared';
import { byAdminKey, byMember, json, preflight, readJson, withStore } from '@/lib/http';

export const OPTIONS = preflight;

/** POST /api/incidents — a volunteer or admin sends a report. Practice records are refused. */
export async function POST(req: Request) {
  const body = IncidentUploadSchema.safeParse(await readJson(req));
  if (!body.success) return json({ error: 'This report is missing details, or is a practice record.' }, 400);
  return withStore(async (store) => {
    const found = await byMember(store, req);
    if (!found) return json({ error: "That team code didn't match. Check it with your admin." }, 403);
    const { created } = await store.addIncident(found.mosque.id, body.data);
    return json({ ok: true, created }, created ? 201 : 200);
  });
}

/** GET /api/incidents — the admin's incident log. */
export async function GET(req: Request) {
  return withStore(async (store) => {
    const found = await byAdminKey(store, req);
    if (!found) return json({ error: 'Only the admin phone can see the incident log.' }, 403);
    return json({ incidents: await store.listIncidents(found.mosque.id) });
  });
}
