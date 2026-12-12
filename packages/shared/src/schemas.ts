import { z } from 'zod';

export const RoleSchema = z.enum(['admin', 'volunteer', 'congregant']);
export type Role = z.infer<typeof RoleSchema>;

export const IncidentTypeSchema = z.enum(['armed', 'medical', 'suspicious', 'fire', 'threat']);
export type IncidentType = z.infer<typeof IncidentTypeSchema>;
export const INCIDENT_TYPES = IncidentTypeSchema.options;

export const ThreatChannelSchema = z.enum(['call', 'letter', 'email', 'online', 'inPerson']);
export type ThreatChannel = z.infer<typeof ThreatChannelSchema>;

export const ContactKindSchema = z.enum(['police', 'fbi', 'cair', 'cisa', 'hospital']);
export type ContactKind = z.infer<typeof ContactKindSchema>;

export const ContactSchema = z.object({
  id: z.string(),
  kind: ContactKindSchema,
  name: z.string().min(1),
  /** Phone numbers are entered or confirmed by an admin. Hirasa never invents them. */
  phone: z.string().optional(),
  url: z.string().url().optional(),
  email: z.string().email().optional(),
  verifiedBy: z.string().optional(),
  verifiedAt: z.string().optional(), // ISO date
  sample: z.boolean().default(false),
});
export type Contact = z.infer<typeof ContactSchema>;

export const MosqueSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  address: z.string().min(1),
  crossStreet: z.string().optional(),
  entrances: z.array(z.string().min(1)).min(1),
  typicalHeadcount: z.number().int().nonnegative(),
  sample: z.boolean().default(false),
});
export type Mosque = z.infer<typeof MosqueSchema>;

export const IncidentSchema = z.object({
  id: z.string(),
  mosqueId: z.string(),
  type: IncidentTypeSchema,
  channel: ThreatChannelSchema.optional(),
  /** Behaviour, vehicles and events only — never what someone looks like. */
  description: z.string().default(''),
  entrance: z.string().optional(),
  createdAt: z.string(),
  practice: z.boolean(),
});
export type Incident = z.infer<typeof IncidentSchema>;
