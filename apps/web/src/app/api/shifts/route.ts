import { readyForShifts, SERVICE_ID } from '@hirasa/shared';
import { z } from 'zod';
import { byAdminKey, byMemberKey, json, preflight, readJson, teamMosqueId, withStore } from '@/lib/http';

export const OPTIONS = preflight;

const Target = z.object({ serviceId: z.string().regex(SERVICE_ID), post: z.string().trim().min(1).max(60) });
const Assign = Target.extend({ memberId: z.string().min(1).max(80).nullable() });
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** GET /api/shifts?from=YYYY-MM-DD — anyone on the team sees who is on which post. */
export async function GET(req: Request) {
  const from = new URL(req.url).searchParams.get('from') ?? '';
  if (!DATE.test(from)) return json({ error: 'Send from=YYYY-MM-DD.' }, 400);
  return withStore(async (store) => {
    const mosqueId = await teamMosqueId(store, req);
    if (!mosqueId) return json({ error: 'Join the team first.' }, 403);
    return json({ shifts: await store.listShifts(mosqueId, from) });
  });
}

/**
 * POST /api/shifts
 *  - a volunteer (member key) claims an open post for themself: { serviceId, post }
 *  - the admin assigns or clears a post: { serviceId, post, memberId | null }
 */
export async function POST(req: Request) {
  const raw = await readJson(req);
  return withStore(async (store) => {
    const admin = await byAdminKey(store, req);
    if (admin) {
      const body = Assign.safeParse(raw);
      if (!body.success || !admin.schedule.posts.includes(body.data.post)) return json({ error: 'That post is not on the schedule.' }, 400);
      if (body.data.memberId && !(await store.listMembers(admin.mosque.id)).some((m) => m.id === body.data.memberId)) {
        return json({ error: 'That volunteer is not on this team.' }, 404);
      }
      const r = await store.assignShift(admin.mosque.id, body.data.serviceId, body.data.post, body.data.memberId);
      return r === 'ok' ? json({ ok: true }) : json({ error: 'That volunteer already has a post at this service.' }, 409);
    }
    const self = await byMemberKey(store, req);
    if (!self) return json({ error: 'Add your name on the Today screen to take shifts.' }, 403);
    const body = Target.safeParse(raw);
    if (!body.success || !self.schedule.posts.includes(body.data.post)) return json({ error: 'That post is not on the schedule.' }, 400);
    if (!readyForShifts(self.member.lessons)) return json({ error: 'Finish the required lessons before your first shift.' }, 403);
    const r = await store.claimShift(self.mosqueId, body.data.serviceId, body.data.post, self.member.id);
    if (r === 'taken') return json({ error: 'Someone just took this post.' }, 409);
    if (r === 'busy') return json({ error: 'You already have a post at this service.' }, 409);
    return json({ ok: true }, 201);
  });
}

/** DELETE /api/shifts { serviceId, post } — a volunteer gives up their own post; the admin can clear any. */
export async function DELETE(req: Request) {
  const body = Target.safeParse(await readJson(req));
  if (!body.success) return json({ error: 'Send serviceId and post.' }, 400);
  return withStore(async (store) => {
    const admin = await byAdminKey(store, req);
    if (admin) {
      await store.releaseShift(admin.mosque.id, body.data.serviceId, body.data.post);
      return json({ ok: true });
    }
    const self = await byMemberKey(store, req);
    if (!self) return json({ error: 'Join the team first.' }, 403);
    const ok = await store.releaseShift(self.mosqueId, body.data.serviceId, body.data.post, self.member.id);
    return ok ? json({ ok: true }) : json({ error: 'That post is not yours.' }, 404);
  });
}
