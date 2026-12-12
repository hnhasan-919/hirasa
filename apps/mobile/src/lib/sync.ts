import { IncidentUploadSchema, type Incident, type IncidentUpload } from '@hirasa/shared';
import type { Auth, Fail, Result } from './api';

export type LocalIncident = Incident & { synced?: boolean };

/**
 * Which records should go to the server. Practice records NEVER leave the phone,
 * and records from the sample masjid stay local too.
 */
export function pendingUploads(incidents: LocalIncident[]): IncidentUpload[] {
  return incidents
    .filter((i) => !i.practice && !i.synced)
    .map((i) => IncidentUploadSchema.safeParse({ ...i, practice: false }))
    .filter((r) => r.success)
    .map((r) => r.data);
}

/** Sends waiting records one by one. Returns the ids the server accepted, and why it stopped if it did. */
export async function syncIncidents(
  incidents: LocalIncident[],
  auth: Auth | null,
  upload: (auth: Auth, i: IncidentUpload) => Promise<Result<true>>,
): Promise<{ sent: string[]; stopped?: Fail }> {
  const sent: string[] = [];
  if (!auth) return { sent };
  for (const i of pendingUploads(incidents)) {
    const r = await upload(auth, i);
    if (r.ok) sent.push(i.id);
    else if (r.reason === 'invalid') continue; // a bad record must not block the others
    else return { sent, stopped: r.reason };
  }
  return { sent };
}
