import { MemberNameSchema, newId, type Member } from '@hirasa/shared';
import { z } from 'zod';
import { byAdminKey, byTeamCode, json, preflight, readJson, withStore } from '@/lib/http';
import { hashSecret, newAdminKey } from '@/lib/secrets';

export const OPTIONS = preflight;

/** POST /api/members (x-team-code) — a volunteer adds their first name. Returns their own key ONCE. */
export async function POST(req: Request) {
  const body = z.object({ name: MemberNameSchema }).safeParse(await readJson(req));
  if (!body.success) return json({ error: 'Please add your first name.' }, 400);
  return withStore(async (store) => {
    const found = await byTeamCode(store, req);
    if (!found) return json({ error: "That team code didn't match. Check it with your admin." }, 404);
    const member: Member = { id: newId('mem'), name: body.data.name, role: 'volunteer', lessons: [], certs: [], joinedAt: new Date().toISOString(), sample: false };
    const memberKey = newAdminKey(); // same strength as the admin key
    await store.createMember(found.mosque.id, member, hashSecret(memberKey));
    return json({ member, memberKey }, 201);
  });
}

/** GET /api/members (x-admin-key) — the people list. Only admins see it. */
export async function GET(req: Request) {
  return withStore(async (store) => {
    const found = await byAdminKey(store, req);
    if (!found) return json({ error: 'Only the admin phone can see the people list.' }, 403);
    return json({ members: await store.listMembers(found.mosque.id) });
  });
}
