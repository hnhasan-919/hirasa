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

/**
 * The admin's own email. Incident reports are emailed here and nowhere else.
 * Kept apart from the masjid profile so volunteers never receive it.
 */
export const AdminEmailSchema = z.email().trim().toLowerCase().max(200);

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

/** Police involvement, for the write-up. */
export const PoliceStatusSchema = z.enum(['notCalled', 'called', 'came']);
export type PoliceStatus = z.infer<typeof PoliceStatusSchema>;
export const POLICE_STATUSES = PoliceStatusSchema.options;

/**
 * The admin's write-up after things are calm. Every field is optional so it can be filled in over days.
 * Like the description, it records roles and actions — never what someone looks like.
 */
export const IncidentWriteUpSchema = z.object({
  /** Roles and names of our own people (volunteers, imam, witnesses who agreed). */
  people: z.string().max(1000).default(''),
  /** What our team did, in order. */
  actions: z.string().max(2000).default(''),
  police: PoliceStatusSchema.optional(),
  policeReport: z.string().max(60).default(''),
  injuries: z.string().max(500).default(''),
  damage: z.string().max(500).default(''),
  /** What still needs doing (repairs, a talk with the board, a new post). */
  followUp: z.string().max(1000).default(''),
  writtenBy: z.string().max(60).default(''),
  updatedAt: z.string().optional(),
});
export type IncidentWriteUp = z.infer<typeof IncidentWriteUpSchema>;

/** True once anything in the write-up has been filled in. */
export function hasWriteUp(w: IncidentWriteUp | undefined): boolean {
  if (!w) return false;
  return !!(w.people || w.actions || w.police || w.policeReport || w.injuries || w.damage || w.followUp || w.writtenBy);
}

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
  writeUp: IncidentWriteUpSchema.optional(),
});
export type Incident = z.infer<typeof IncidentSchema>;

/** What the admin can change on a record afterwards. */
export const IncidentPatchSchema = z
  .object({
    status: IncidentStatusSchema,
    description: z.string().max(2000),
    /** null clears it. */
    entrance: z.string().max(60).nullable(),
    writeUp: IncidentWriteUpSchema,
  })
  .partial()
  .refine((p) => Object.keys(p).length > 0, 'Nothing to change.');
export type IncidentPatch = z.infer<typeof IncidentPatchSchema>;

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
