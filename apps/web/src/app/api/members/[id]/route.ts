import { MemberAdminPatchSchema, MemberSelfPatchSchema } from '@hirasa/shared';
import { byAdminKey, byMemberKey, json, preflight, readJson, withStore } from '@/lib/http';

export const OPTIONS = preflight;

/**
 * PATCH /api/members/:id
 *  - admin key: role and certifications
 *  - the volunteer's own member key: their name and finished lessons
 */
export async function PATCH(req: Request, ctx: RouteContext<'/api/members/[id]'>) {
  const { id } = await ctx.params;
  const raw = await readJson(req);
  return withStore(async (store) => {
    const admin = await byAdminKey(store, req);
    if (admin) {
      const patch = MemberAdminPatchSchema.safeParse(raw);
      if (!patch.success) return json({ error: 'Some details are not valid.' }, 400);
      const member = await store.updateMember(admin.mosque.id, id, patch.data);
      return member ? json({ member }) : json({ error: 'That volunteer is not on this team.' }, 404);
    }
    const self = await byMemberKey(store, req);
    if (!self || self.member.id !== id) return json({ error: 'You can only change your own details.' }, 403);
    const patch = MemberSelfPatchSchema.safeParse(raw);
    if (!patch.success) return json({ error: 'Some details are not valid.' }, 400);
    const member = await store.updateMember(self.mosqueId, id, patch.data);
    return member ? json({ member }) : json({ error: 'Not found.' }, 404);
  });
}

/** DELETE /api/members/:id (admin) — removes a volunteer and opens up their shifts. */
export async function DELETE(req: Request, ctx: RouteContext<'/api/members/[id]'>) {
  const { id } = await ctx.params;
  return withStore(async (store) => {
    const admin = await byAdminKey(store, req);
    if (!admin) return json({ error: 'Only the admin phone can remove volunteers.' }, 403);
    return (await store.deleteMember(admin.mosque.id, id)) ? json({ ok: true }) : json({ error: 'That volunteer is not on this team.' }, 404);
  });
}
