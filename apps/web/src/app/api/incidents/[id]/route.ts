import { IncidentStatusSchema } from '@hirasa/shared';
import { z } from 'zod';
import { byAdminKey, json, preflight, readJson, withStore } from '@/lib/http';

export const OPTIONS = preflight;

/** PATCH /api/incidents/:id — the admin marks an incident resolved (or open again). */
export async function PATCH(req: Request, ctx: RouteContext<'/api/incidents/[id]'>) {
  const { id } = await ctx.params;
  const body = z.object({ status: IncidentStatusSchema }).safeParse(await readJson(req));
  if (!body.success) return json({ error: 'Send a status of open or resolved.' }, 400);
  return withStore(async (store) => {
    const found = await byAdminKey(store, req);
    if (!found) return json({ error: 'Only the admin phone can change incidents.' }, 403);
    const ok = await store.setIncidentStatus(found.mosque.id, id, body.data.status);
    return ok ? json({ ok: true }) : json({ error: 'Incident not found.' }, 404);
  });
}
