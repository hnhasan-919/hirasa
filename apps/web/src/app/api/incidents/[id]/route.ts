import { IncidentPatchSchema } from '@hirasa/shared';
import { byAdminKey, json, preflight, readJson, withStore } from '@/lib/http';

export const OPTIONS = preflight;

/** PATCH /api/incidents/:id — the admin resolves or reopens an incident, or edits its write-up. */
export async function PATCH(req: Request, ctx: RouteContext<'/api/incidents/[id]'>) {
  const { id } = await ctx.params;
  const body = IncidentPatchSchema.safeParse(await readJson(req));
  if (!body.success) return json({ error: 'Send a status, description, place or write-up to change.' }, 400);
  return withStore(async (store) => {
    const found = await byAdminKey(store, req);
    if (!found) return json({ error: 'Only the admin phone can change incidents.' }, 403);
    const ok = await store.updateIncident(found.mosque.id, id, body.data);
    return ok ? json({ ok: true }) : json({ error: 'Incident not found.' }, 404);
  });
}
