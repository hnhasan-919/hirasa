import { z } from 'zod';

export const RoleSchema = z.enum(['admin', 'volunteer', 'congregant']);
export type Role = z.infer<typeof RoleSchema>;

export const IncidentTypeSchema = z.enum(['armed', 'medical', 'suspicious', 'fire', 'threat']);
export type IncidentType = z.infer<typeof IncidentTypeSchema>;
export const INCIDENT_TYPES = IncidentTypeSchema.options;

export const ThreatChannelSchema = z.enum(['call', 'letter', 'email', 'online', 'inPerson']);
export type ThreatChannel = z.infer<typeof ThreatChannelSchema>;

export const ContactKindSchema = z.enum(['police', 'fbi', 'cair', 'cisa', 'hospital', 'fire', 'other']);
export type ContactKind = z.infer<typeof ContactKindSchema>;

export const ContactSchema = z.object({
  id: z.string(),
  kind: ContactKindSchema,
  name: z.string().min(1),
  /** Phone numbers are entered or confirmed by an admin. Hirasa never invents them. */
  phone: z.string().optional(),
  url: z.string().url().optional(),
  email: z.string().email().optional(),
  address: z.string().trim().max(200).optional(),
  /** The web page a suggested contact was found on, so the admin can check it. */
  source: z.string().url().max(500).optional(),
  verifiedBy: z.string().optional(),
  verifiedAt: z.string().optional(), // ISO date
  sample: z.boolean().default(false),
});
export type Contact = z.infer<typeof ContactSchema>;

export const MosqueSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1).max(120),
  address: z.string().trim().min(1).max(200),
  crossStreet: z.string().trim().max(120).optional(),
  /** Used for prayer times. Optional: set from the phone's location while standing at the masjid. */
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  entrances: z.array(z.string().trim().min(1).max(60)).min(1).max(12),
  typicalHeadcount: z.number().int().nonnegative().max(100000),
  /** Shown on "Checked by …" when the admin confirms a contact. */
  adminName: z.string().trim().max(80).optional(),
  /** The masjid's website. Prayer times are read from it during setup. */
  website: z.string().url().max(300).optional(),
  sample: z.boolean().default(false),
});
export type Mosque = z.infer<typeof MosqueSchema>;

/** What an admin fills in during setup (the server assigns the id). */
export const MosqueInputSchema = MosqueSchema.omit({ id: true, sample: true });
export type MosqueInput = z.infer<typeof MosqueInputSchema>;

/** What a volunteer saw, for the Report tab. */
export const ReportKindSchema = z.enum(['person', 'item', 'vehicle', 'harassment', 'other']);
export type ReportKind = z.infer<typeof ReportKindSchema>;
export const REPORT_KINDS = ReportKindSchema.options;

/** Which incident type a volunteer report is filed under. */
export function incidentTypeForReport(kind: ReportKind): IncidentType {
  return kind === 'harassment' ? 'threat' : 'suspicious';
}

export const IncidentStatusSchema = z.enum(['open', 'resolved']);
export type IncidentStatus = z.infer<typeof IncidentStatusSchema>;

export const IncidentSchema = z.object({
  /** Made on the phone, so a report saved offline keeps the same id when it syncs (no duplicates). */
  id: z.string().min(8).max(64),
  mosqueId: z.string(),
  type: IncidentTypeSchema,
  /** "help" = from the Help now flow, "report" = from a volunteer's Report tab. */
  source: z.enum(['help', 'report']).default('help'),
  reportKind: ReportKindSchema.optional(),
  channel: ThreatChannelSchema.optional(),
  /** Behaviour, vehicles and events only — never what someone looks like. */
  description: z.string().max(2000).default(''),
  entrance: z.string().max(60).optional(),
  status: IncidentStatusSchema.default('open'),
  createdAt: z.string(),
  practice: z.boolean(),
});
export type Incident = z.infer<typeof IncidentSchema>;

/** What a phone sends to the server. Practice records are never sent, so practice must be false. */
export const IncidentUploadSchema = IncidentSchema.omit({ mosqueId: true, status: true }).extend({
  practice: z.literal(false),
  createdAt: z.iso.datetime(),
});
export type IncidentUpload = z.infer<typeof IncidentUploadSchema>;

/** A random id that works offline. Not secret — just unique. */
export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Team codes are what volunteers type to join. Letters that look alike (0/O, 1/I/L) are left out.
 * Format: ABCD-EFGH.
 */
export const TEAM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const TeamCodeSchema = z
  .string()
  .transform((s) => s.toUpperCase().replace(/[^A-Z0-9]/g, ''))
  .pipe(z.string().length(8).regex(new RegExp(`^[${TEAM_CODE_ALPHABET}]+$`)))
  .transform((s) => `${s.slice(0, 4)}-${s.slice(4)}`);
