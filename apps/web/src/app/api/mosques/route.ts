import { AdminEmailSchema, ContactSchema, MosqueInputSchema, newId } from '@hirasa/shared';
import { z } from 'zod';
import { byAdminKey, json, preflight, readJson, withStore } from '@/lib/http';
import { hashSecret, newAdminKey, newTeamCode } from '@/lib/secrets';

const Body = z.object({ mosque: MosqueInputSchema, contacts: z.array(ContactSchema).max(50).default([]), adminEmail: AdminEmailSchema.optional() });

export const OPTIONS = preflight;

/** POST /api/mosques — an admin registers their masjid. Returns the team code and admin key ONCE. */
export async function POST(req: Request) {
  const body = Body.safeParse(await readJson(req));
  if (!body.success) return json({ error: 'Some setup details are missing or too long.' }, 400);
  return withStore(async (store) => {
    const mosque = { ...body.data.mosque, id: newId('m'), sample: false };
    const teamCode = newTeamCode();
    const adminKey = newAdminKey();
    await store.createMosque(mosque, body.data.contacts.map((c) => ({ ...c, sample: false })), hashSecret(teamCode), hashSecret(adminKey));
    if (body.data.adminEmail) await store.setAdminEmail(mosque.id, body.data.adminEmail);
    return json({ mosque, teamCode, adminKey }, 201);
  });
}

/** PUT /api/mosques — the admin updates the masjid details and contacts. */
export async function PUT(req: Request) {
  const body = Body.safeParse(await readJson(req));
  if (!body.success) return json({ error: 'Some details are missing or too long.' }, 400);
  return withStore(async (store) => {
    const found = await byAdminKey(store, req);
    if (!found) return json({ error: 'Only the admin phone can change these details.' }, 403);
    await store.updateMosque(found.mosque.id, body.data.mosque, body.data.contacts);
    if (body.data.adminEmail) await store.setAdminEmail(found.mosque.id, body.data.adminEmail);
    return json({ ok: true });
  });
}

/** DELETE /api/mosques — the admin erases the masjid, its contacts and every report. Cannot be undone. */
export async function DELETE(req: Request) {
  return withStore(async (store) => {
    const found = await byAdminKey(store, req);
    if (!found) return json({ error: 'Only the admin phone can delete this masjid.' }, 403);
    await store.deleteMosque(found.mosque.id);
    return json({ ok: true });
  });
}
