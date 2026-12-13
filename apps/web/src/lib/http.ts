import { TeamCodeSchema } from '@hirasa/shared';
import { getStore, type Store } from './store';
import { hashSecret } from './secrets';

/**
 * The phone app calls these APIs. Access is by team code or admin key in a header — no cookies —
 * so allowing any origin is safe and lets the web preview of the app work too.
 */
export const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
  'access-control-allow-headers': 'content-type,x-team-code,x-admin-key,x-member-key',
  'access-control-max-age': '86400',
};

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { ...CORS, 'cache-control': 'no-store' } });
}

export function preflight() {
  return new Response(null, { status: 204, headers: CORS });
}

export const NOT_SET_UP = () => json({ error: 'Team sharing is not set up on the server yet. Your data is saved on your phone.' }, 503);

export async function withStore(fn: (s: Store) => Promise<Response>): Promise<Response> {
  const store = await getStore();
  if (!store) return NOT_SET_UP();
  try {
    return await fn(store);
  } catch (e) {
    console.error(e);
    return json({ error: 'Something went wrong on the server. Your data is still saved on your phone.' }, 500);
  }
}

export async function byTeamCode(store: Store, req: Request) {
  const code = TeamCodeSchema.safeParse(req.headers.get('x-team-code') ?? '');
  return code.success ? store.findByTeamCode(hashSecret(code.data)) : null;
}

export async function byAdminKey(store: Store, req: Request) {
  const key = req.headers.get('x-admin-key');
  return key && key.length >= 20 && key.length <= 100 ? store.findByAdminKey(hashSecret(key)) : null;
}

/** Either the team code (volunteer) or admin key (admin). */
export async function byMember(store: Store, req: Request) {
  return (await byAdminKey(store, req)) ?? (await byTeamCode(store, req));
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

/** A volunteer's own key, made when they add their name. Lets them claim shifts and save lessons. */
export async function byMemberKey(store: Store, req: Request) {
  const key = req.headers.get('x-member-key');
  return key && key.length >= 20 && key.length <= 100 ? store.findMemberByKey(hashSecret(key)) : null;
}

/** The masjid id for anyone on the team: admin key, member key or team code. */
export async function teamMosqueId(store: Store, req: Request): Promise<string | null> {
  const admin = await byAdminKey(store, req);
  if (admin) return admin.mosque.id;
  const member = await byMemberKey(store, req);
  if (member) return member.mosqueId;
  return (await byTeamCode(store, req))?.mosque.id ?? null;
}
