import { z } from 'zod';

/**
 * People and training. Hirasa keeps only what it needs: a first name, a role, which lessons are done,
 * and certifications with expiry dates. No phone numbers, photos or attendance.
 */

export const MemberRoleSchema = z.enum(['volunteer', 'lead']);
export type MemberRole = z.infer<typeof MemberRoleSchema>;

export const CertKindSchema = z.enum(['cpr', 'stopTheBleed', 'firstAid']);
export type CertKind = z.infer<typeof CertKindSchema>;
export const CERT_KINDS = CertKindSchema.options;

export const CertSchema = z.object({
  kind: CertKindSchema,
  /** YYYY-MM-DD */
  expires: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type Cert = z.infer<typeof CertSchema>;

/** Lessons. Text lives in the translations (lessons.<id>); this is the structure and the answer key. */
export const LESSONS = [
  { id: 'greeting', required: true, minutes: 4, sections: 4, answers: [1, 2, 0] },
  { id: 'reporting', required: true, minutes: 4, sections: 4, answers: [0, 1, 2] },
  { id: 'helpNow', required: true, minutes: 3, sections: 3, answers: [2, 0, 1], practiceRun: true },
] as const;
export type LessonId = (typeof LESSONS)[number]['id'];
export const LessonIdSchema = z.enum(LESSONS.map((l) => l.id) as [LessonId, ...LessonId[]]);
export const REQUIRED_LESSONS: LessonId[] = LESSONS.filter((l) => l.required).map((l) => l.id);

/** A volunteer must finish the required lessons before claiming a first shift. */
export function readyForShifts(lessonsDone: readonly string[]): boolean {
  return REQUIRED_LESSONS.every((id) => lessonsDone.includes(id));
}

export const MemberNameSchema = z.string().trim().min(1).max(40);

export const MemberSchema = z.object({
  id: z.string(),
  name: MemberNameSchema,
  role: MemberRoleSchema.default('volunteer'),
  lessons: z.array(LessonIdSchema).default([]),
  certs: z.array(CertSchema).max(10).default([]),
  joinedAt: z.string(),
  sample: z.boolean().default(false),
});
export type Member = z.infer<typeof MemberSchema>;

/** What the admin may change about a volunteer. lessons: credited after a lesson the admin taught in person. */
export const MemberAdminPatchSchema = z.object({ role: MemberRoleSchema.optional(), certs: z.array(CertSchema).max(10).optional(), lessons: z.array(LessonIdSchema).max(20).optional() });
/** What a volunteer may change about themself. */
export const MemberSelfPatchSchema = z.object({ name: MemberNameSchema.optional(), lessons: z.array(LessonIdSchema).max(20).optional() });

export type CertStatus = 'valid' | 'expiring' | 'expired';
/** "expiring" = within 60 days. */
export function certStatus(c: Cert, today: string): CertStatus {
  if (c.expires < today) return 'expired';
  const soon = new Date(`${today}T00:00:00Z`);
  soon.setUTCDate(soon.getUTCDate() + 60);
  return c.expires <= soon.toISOString().slice(0, 10) ? 'expiring' : 'valid';
}

/** FICTIONAL sample volunteers for the demo masjid. Not real people. */
export const DEMO_MEMBERS: Member[] = [
  { id: 'mem-sample-1', name: 'Yusuf (sample)', role: 'lead', lessons: ['greeting', 'reporting', 'helpNow'], certs: [{ kind: 'cpr', expires: '2027-09-01' }, { kind: 'stopTheBleed', expires: '2027-01-15' }], joinedAt: '2026-11-01T00:00:00.000Z', sample: true },
  { id: 'mem-sample-2', name: 'Amina (sample)', role: 'volunteer', lessons: ['greeting', 'reporting', 'helpNow'], certs: [{ kind: 'firstAid', expires: '2028-03-01' }], joinedAt: '2026-11-03T00:00:00.000Z', sample: true },
  { id: 'mem-sample-3', name: 'Bilal (sample)', role: 'volunteer', lessons: ['greeting'], certs: [], joinedAt: '2026-11-10T00:00:00.000Z', sample: true },
];
