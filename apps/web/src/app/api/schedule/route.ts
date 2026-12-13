import { ScheduleSettingsSchema } from '@hirasa/shared';
import { byAdminKey, json, preflight, readJson, withStore } from '@/lib/http';

export const OPTIONS = preflight;

/** PUT /api/schedule — the admin saves posts, risk levels, events and the volunteer note. */
export async function PUT(req: Request) {
  const body = ScheduleSettingsSchema.safeParse(await readJson(req));
  if (!body.success) return json({ error: 'Some schedule settings are missing or not valid.' }, 400);
  return withStore(async (store) => {
    const found = await byAdminKey(store, req);
    if (!found) return json({ error: 'Only the admin phone can change the schedule.' }, 403);
    await store.updateSchedule(found.mosque.id, body.data);
    return json({ ok: true });
  });
}
