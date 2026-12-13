/**
 * Phase 4 (admin only): a security self-assessment, a readiness score, and a grant application draft.
 *
 * The self-assessment is Hirasa's own short checklist, written in plain words and organized around the
 * topics CISA's guidance for houses of worship covers. It is not CISA's official assessment.
 * Question text lives in the translations (assessment.q.<id>); this file holds the structure and scoring.
 */
import { z } from 'zod';
import { certStatus, REQUIRED_LESSONS, type Member } from './people';
import type { Contact, Incident, Mosque } from './schemas';

export const ASSESSMENT = [
  { id: 'plan', questions: ['planWritten', 'planReviewed', 'planLead'] },
  { id: 'training', questions: ['trainVolunteers', 'trainDrill', 'trainMedical'] },
  { id: 'access', questions: ['accessDoors', 'accessLock', 'accessKeys'] },
  { id: 'outside', questions: ['outsideLighting', 'outsideViews', 'outsideFireLane'] },
  { id: 'cameras', questions: ['camerasCover', 'camerasKeep'] },
  { id: 'comms', questions: ['commsAlert', 'commsContacts', 'commsReporting'] },
  { id: 'partners', questions: ['partnersPolice', 'partnersNeighbors', 'partnersFire'] },
  { id: 'medical', questions: ['medicalKits', 'medicalAed', 'medicalExits'] },
  { id: 'online', questions: ['onlineAccounts', 'onlineThreats'] },
] as const;

export type AssessmentSection = (typeof ASSESSMENT)[number]['id'];
export type QuestionId = (typeof ASSESSMENT)[number]['questions'][number];
export const QUESTION_IDS = ASSESSMENT.flatMap((s) => s.questions as readonly QuestionId[]);

export const AnswerSchema = z.enum(['yes', 'partly', 'no', 'unsure']);
export type Answer = z.infer<typeof AnswerSchema>;
export const ANSWERS = AnswerSchema.options;

export const AssessmentSchema = z.object({
  answers: z.partialRecord(z.enum(QUESTION_IDS as [QuestionId, ...QuestionId[]]), AnswerSchema).default({}),
  updatedAt: z.string().optional(),
});
export type Assessment = z.infer<typeof AssessmentSchema>;

const VALUE: Record<Answer, number> = { yes: 1, partly: 0.5, no: 0, unsure: 0 };

/** answered: how many questions have any answer. score: 0–1, unanswered counting as 0. */
export function assessmentScore(a: Assessment): { answered: number; total: number; score: number; sections: Record<AssessmentSection, number> } {
  const sections = {} as Record<AssessmentSection, number>;
  let sum = 0;
  let answered = 0;
  for (const s of ASSESSMENT) {
    let ss = 0;
    for (const q of s.questions) {
      const v = a.answers[q];
      if (v) answered++;
      ss += v ? VALUE[v] : 0;
    }
    sections[s.id] = ss / s.questions.length;
    sum += ss;
  }
  return { answered, total: QUESTION_IDS.length, score: sum / QUESTION_IDS.length, sections };
}

/** Questions answered "no", "partly" or "not sure": the gaps to work on. */
export function assessmentGaps(a: Assessment): QuestionId[] {
  return QUESTION_IDS.filter((q) => a.answers[q] && a.answers[q] !== 'yes');
}

// ---------------------------------------------------------------- readiness score

export type ReadinessItemId = 'setup' | 'contacts' | 'team' | 'training' | 'coverage' | 'certs' | 'assessment';
export type ReadinessItem = { id: ReadinessItemId; points: number; max: number };
export type ReadinessInput = {
  usingSample: boolean;
  contacts: Contact[];
  members: Member[];
  /** Posts needed and filled over the coming week. */
  coverage: { filled: number; required: number };
  assessment: Assessment;
  today: string;
};

/** 0–100, from parts the admin can act on. Each item says how many points it's worth. */
export function readiness(input: ReadinessInput): { score: number; items: ReadinessItem[] } {
  const { usingSample, contacts, members, coverage, assessment, today } = input;
  const real = !usingSample;
  const has = (k: Contact['kind']) => contacts.some((c) => c.kind === k);
  const trained = members.filter((m) => REQUIRED_LESSONS.every((l) => m.lessons.includes(l))).length;
  const certified = members.filter((m) => m.certs.some((c) => certStatus(c, today) !== 'expired')).length;
  const items: ReadinessItem[] = [
    { id: 'setup', max: 10, points: real ? 10 : 0 },
    { id: 'contacts', max: 10, points: real ? (has('police') ? 5 : 0) + (has('hospital') ? 5 : 0) : 0 },
    { id: 'team', max: 10, points: real ? Math.min(members.length, 4) * 2.5 : 0 },
    { id: 'training', max: 20, points: real && members.length ? (20 * trained) / members.length : 0 },
    { id: 'coverage', max: 15, points: real && coverage.required ? (15 * coverage.filled) / coverage.required : 0 },
    { id: 'certs', max: 10, points: real ? Math.min(certified, 2) * 5 : 0 },
    { id: 'assessment', max: 25, points: 25 * assessmentScore(assessment).score },
  ];
  const score = Math.round(items.reduce((s, i) => s + i.points, 0));
  return { score, items: items.map((i) => ({ ...i, points: Math.round(i.points) })) };
}

// ---------------------------------------------------------------- grant draft

/**
 * Plain English labels for the draft. Grant applications are submitted in English, so the draft is
 * always in English, whatever language the app is in.
 */
const GAP_TEXT: Record<QuestionId, string> = {
  planWritten: 'There is no written security and emergency plan.',
  planReviewed: 'The security plan has not been reviewed in the last 12 months.',
  planLead: 'No security lead and backup are formally named.',
  trainVolunteers: 'Not all volunteers have completed basic security training.',
  trainDrill: 'No emergency drill (evacuation, lockdown or medical) has been held in the last 12 months.',
  trainMedical: 'A person trained in first aid or CPR is not present at every prayer.',
  accessDoors: 'Which doors are open during each prayer, and who watches them, is not consistently planned.',
  accessLock: 'Unused doors are not always locked, or cannot be locked quickly from inside.',
  accessKeys: 'Keys and access codes are not tracked or collected when people leave.',
  outsideLighting: 'Entrances, parking and walkways are not well lit at night.',
  outsideViews: 'Landscaping, bins or parked cars block views of the entrances.',
  outsideFireLane: 'Fire lanes and emergency access are not always kept clear.',
  camerasCover: 'Cameras do not cover the main entrances and parking.',
  camerasKeep: 'Camera recordings are not kept for 30 days, or no one knows how to export them.',
  commsAlert: 'There is no quick way to alert everyone inside the building.',
  commsContacts: 'Emergency and community contacts are not written down and easy to find.',
  commsReporting: 'Volunteers do not all know how to report suspicious activity.',
  partnersPolice: 'The masjid has not met with local police in the last year.',
  partnersNeighbors: 'The masjid does not share concerns with neighbors or nearby houses of worship.',
  partnersFire: 'The local fire department has not walked through the building.',
  medicalKits: 'First aid and bleeding control kits are missing, or people do not know where they are.',
  medicalAed: 'There is no AED (defibrillator), or it is not checked regularly.',
  medicalExits: 'Exit signs do not all work, or exits are sometimes blocked.',
  onlineAccounts: 'Website, email and social media accounts do not all use strong passwords and two-step sign-in.',
  onlineThreats: 'Online threats are not consistently saved and reported.',
};

/** Projects the draft suggests for a gap. Costs are always left for the admin to fill in. */
const GAP_PROJECT: Partial<Record<QuestionId, string>> = {
  planWritten: 'Security planning: write an emergency and security plan with a qualified consultant',
  planReviewed: 'Security planning: review and update the security plan',
  trainDrill: 'Exercises: hold an emergency drill with volunteers and staff',
  trainMedical: 'Training: first aid, CPR and Stop the Bleed courses for volunteers',
  trainVolunteers: 'Training: security awareness training for volunteers',
  accessLock: 'Physical security: door hardening and locks that can be secured quickly from inside',
  accessKeys: 'Access control: an access control system to replace untracked keys',
  outsideLighting: 'Physical security: exterior lighting for entrances, parking and walkways',
  outsideViews: 'Physical security: landscaping changes to keep clear sight lines to entrances',
  camerasCover: 'Physical security: security cameras covering entrances and parking',
  camerasKeep: 'Physical security: video recording equipment with at least 30 days of storage',
  commsAlert: 'Equipment: a public address or emergency notification system',
  medicalKits: 'Equipment: bleeding control and first aid kits at each entrance',
};

export type GrantInput = {
  mosque: Mosque;
  members: Member[];
  /** Real incidents only (practice runs are left out by the caller or here). */
  incidents: Pick<Incident, 'type' | 'source' | 'reportKind' | 'channel' | 'createdAt' | 'practice'>[];
  assessment: Assessment;
  servicesPerWeek: number;
  today: string;
};

const FILL = (what: string) => `[Fill in: ${what}]`;

const TYPE_LABEL: Record<Incident['type'], string> = {
  armed: 'armed threat',
  medical: 'medical emergency',
  suspicious: 'suspicious activity',
  fire: 'fire',
  threat: 'threat',
};

/**
 * A starting draft for a Nonprofit Security Grant Program (NSGP) application, built only from what
 * the admin has entered in Hirasa. Anything Hirasa doesn't know is left as [Fill in: …], never guessed.
 */
export function grantDraft(g: GrantInput): string {
  const { mosque, members, assessment, servicesPerWeek, today } = g;
  const yearAgo = new Date(`${today}T00:00:00Z`);
  yearAgo.setUTCFullYear(yearAgo.getUTCFullYear() - 1);
  const recent = g.incidents.filter((i) => !i.practice && i.createdAt >= yearAgo.toISOString());
  const byType = new Map<string, number>();
  for (const i of recent) byType.set(TYPE_LABEL[i.type], (byType.get(TYPE_LABEL[i.type]) ?? 0) + 1);
  const gaps = assessmentGaps(assessment);
  const projects = [...new Set(gaps.map((q) => GAP_PROJECT[q]).filter((p): p is string => !!p))];
  const trained = members.filter((m) => REQUIRED_LESSONS.every((l) => m.lessons.includes(l))).length;
  const certified = members.filter((m) => m.certs.some((c) => certStatus(c, today) !== 'expired')).length;
  const { answered, total } = assessmentScore(assessment);

  const lines: string[] = [];
  const h = (s: string) => lines.push('', s.toUpperCase(), '');
  lines.push(
    `DRAFT: Nonprofit Security Grant Program (NSGP) Investment Justification`,
    `${mosque.name}`,
    `Prepared with Hirasa on ${today}. This is a starting draft. Check every detail, and follow the current NSGP Notice of Funding Opportunity and your state's instructions and deadlines.`,
  );

  h('1. Applicant information');
  lines.push(
    `Organization name: ${mosque.name}`,
    `Physical address: ${mosque.address}`,
    `Organization type: Place of worship (masjid)`,
    `Unique Entity ID (UEI): ${FILL('your UEI from SAM.gov')}`,
    `Point of contact: ${mosque.adminName ? mosque.adminName : FILL('name')}, ${FILL('title, phone and email')}`,
  );

  h('2. Background');
  lines.push(
    `${mosque.name} is a masjid that serves ${FILL('describe your community: who attends and the programs you run')}.`,
    `About ${mosque.typicalHeadcount} people attend the busiest prayer. ${
      servicesPerWeek > 0
        ? `Hirasa schedules about ${servicesPerWeek} prayer services and events each week, ${FILL('add other regular programs such as school, youth or community events')}.`
        : FILL('how many prayers, programs and events you hold each week')
    }`,
    `As a visible place of Muslim worship, the masjid's symbolic value makes it a potential target for hate-motivated violence. ${FILL('describe anything that raises your risk, such as location, media attention or recent events')}.`,
  );

  h('3. Threats and incidents');
  if (recent.length) {
    lines.push(`In the last 12 months, volunteers recorded ${recent.length} security ${recent.length === 1 ? 'incident' : 'incidents'} in Hirasa:`);
    for (const [label, n] of byType) lines.push(`- ${label}: ${n}`);
    lines.push(FILL('describe the most serious incidents: what happened, when, and whether police were called or a report number exists'));
  } else {
    lines.push(`No incidents were recorded in Hirasa in the last 12 months. ${FILL('describe any threats or incidents from before you used Hirasa, or against similar masjids nearby')}`);
  }

  h('4. Vulnerabilities');
  if (answered === 0) {
    lines.push(FILL('complete the self-assessment in Hirasa, or describe your security gaps'));
  } else {
    lines.push(`A self-assessment completed in Hirasa (${answered} of ${total} questions answered) found these gaps:`);
    if (gaps.length) for (const q of gaps) lines.push(`- ${GAP_TEXT[q]}`);
    else lines.push('- No gaps were identified in the questions answered.');
    lines.push(FILL('add findings from any professional security or vulnerability assessment, which many states require'));
  }

  h('5. Current security measures');
  lines.push(
    `- A volunteer security team of ${members.length} ${members.length === 1 ? 'person' : 'people'}, coordinated through Hirasa, covering doors during prayers.`,
    `- ${trained} ${trained === 1 ? 'volunteer has' : 'volunteers have'} completed Hirasa's required training: greeting and noticing, reporting, and calling 911 quickly.`,
    `- ${certified} ${certified === 1 ? 'volunteer holds' : 'volunteers hold'} a current CPR, first aid or Stop the Bleed certification.`,
    `- Emergency contacts and a 911 script with the masjid's address and entrances are available to every volunteer.`,
  );

  h('6. Proposed projects');
  if (projects.length) {
    for (const p of projects) lines.push(`- ${p}. Cost: ${FILL('quote')}`);
  } else {
    lines.push(FILL('list the equipment, planning, training or exercise projects you are requesting, with a cost for each'));
  }
  lines.push(`Total request: ${FILL('total, within the current NSGP limit')}`);

  h('7. Milestones');
  lines.push(FILL('key steps and dates, such as getting quotes, approvals, installation and training'));

  h('8. Project management');
  lines.push(`${mosque.adminName ? mosque.adminName : FILL('name')} will manage the projects. ${FILL('describe their experience and who else will help')}`);

  h('9. Impact');
  lines.push(
    `These projects will close the gaps listed above, help volunteers notice and report concerns sooner, and shorten the time to call for help, making the masjid safer for the ${mosque.typicalHeadcount} people who attend its busiest prayer.`,
    FILL('add measurable outcomes'),
  );

  return lines.join('\n');
}
