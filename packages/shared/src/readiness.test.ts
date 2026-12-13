import { describe, expect, it } from 'vitest';
import { assessmentGaps, assessmentScore, AssessmentSchema, grantDraft, QUESTION_IDS, readiness, type Assessment } from './readiness';
import { MemberAdminPatchSchema, type Member } from './people';
import type { Mosque } from './schemas';

// Fictional data only.
const mosque: Mosque = { id: 'm-x', name: 'Test Masjid', address: '1 Example Road, Testville', entrances: ['Front door'], typicalHeadcount: 120, adminName: 'Sample Admin', sample: false };
const member = (id: string, lessons: Member['lessons'], certs: Member['certs'] = []): Member => ({ id, name: id, role: 'volunteer', lessons, certs, joinedAt: '2026-11-01T00:00:00.000Z', sample: false });
const all: Member['lessons'] = ['greeting', 'reporting', 'helpNow'];
const empty: Assessment = { answers: {} };
const allYes: Assessment = { answers: Object.fromEntries(QUESTION_IDS.map((q) => [q, 'yes'])) };

describe('assessment', () => {
  it('scores yes as 1, partly as half, and no, not sure or blank as 0', () => {
    expect(assessmentScore(empty)).toMatchObject({ answered: 0, score: 0 });
    expect(assessmentScore(allYes).score).toBe(1);
    const s = assessmentScore({ answers: { planWritten: 'partly', planReviewed: 'no', planLead: 'unsure' } });
    expect(s.answered).toBe(3);
    expect(s.sections.plan).toBeCloseTo(1 / 6);
  });
  it('lists gaps for every answer except yes', () => {
    expect(assessmentGaps({ answers: { planWritten: 'yes', camerasCover: 'no', medicalAed: 'unsure' } })).toEqual(['camerasCover', 'medicalAed']);
  });
  it('rejects unknown questions and answers', () => {
    expect(AssessmentSchema.safeParse({ answers: { nope: 'yes' } }).success).toBe(false);
    expect(AssessmentSchema.safeParse({ answers: { planWritten: 'maybe' } }).success).toBe(false);
  });
});

describe('readiness', () => {
  const base = { usingSample: false, contacts: [], members: [], coverage: { filled: 0, required: 0 }, assessment: empty, today: '2026-12-13' };
  it('is 10 for a masjid that is only set up', () => {
    expect(readiness(base).score).toBe(10);
  });
  it('is 0 on the sample masjid, apart from the self-assessment', () => {
    expect(readiness({ ...base, usingSample: true }).score).toBe(0);
    expect(readiness({ ...base, usingSample: true, assessment: allYes }).score).toBe(25);
  });
  it('reaches 100 when everything is in place', () => {
    const r = readiness({
      ...base,
      contacts: [{ id: 'c1', kind: 'police', name: 'Police', phone: '555-0100' }, { id: 'c2', kind: 'hospital', name: 'Hospital', phone: '555-0101' }] as never,
      members: [member('a', all, [{ kind: 'cpr', expires: '2027-06-01' }]), member('b', all, [{ kind: 'firstAid', expires: '2027-06-01' }]), member('c', all), member('d', all)],
      coverage: { filled: 10, required: 10 },
      assessment: allYes,
    });
    expect(r.score).toBe(100);
    expect(r.items.every((i) => i.points === i.max)).toBe(true);
  });
  it('counts training by share of volunteers and ignores expired certificates', () => {
    const r = readiness({ ...base, members: [member('a', all, [{ kind: 'cpr', expires: '2026-01-01' }]), member('b', ['greeting'])] });
    expect(r.items.find((i) => i.id === 'training')?.points).toBe(10);
    expect(r.items.find((i) => i.id === 'certs')?.points).toBe(0);
  });
});

describe('grant draft', () => {
  const g = { mosque, members: [member('a', all)], incidents: [], assessment: empty, servicesPerWeek: 36, today: '2026-12-13' };
  it('uses only what the admin entered and leaves the rest to fill in', () => {
    const d = grantDraft(g);
    expect(d).toContain('Test Masjid');
    expect(d).toContain('1 Example Road, Testville');
    expect(d).toContain('About 120 people');
    expect(d).toContain('[Fill in: your UEI from SAM.gov]');
    expect(d).toContain('[Fill in: complete the self-assessment');
    expect(d).not.toMatch(/\$\s?\d/); // never invents costs
    expect(d).toContain('about 36 prayer services');
    expect(grantDraft({ ...g, servicesPerWeek: 0 })).toContain('[Fill in: how many prayers, programs and events you hold each week]');
  });
  it('turns gaps into vulnerabilities and projects, and counts only real incidents from the last year', () => {
    const d = grantDraft({
      ...g,
      assessment: { answers: { camerasCover: 'no', planWritten: 'yes', outsideLighting: 'partly' } },
      incidents: [
        { type: 'suspicious', source: 'report', createdAt: '2026-10-01T10:00:00.000Z', practice: false },
        { type: 'suspicious', source: 'report', createdAt: '2026-11-01T10:00:00.000Z', practice: true },
        { type: 'threat', source: 'report', createdAt: '2025-01-01T10:00:00.000Z', practice: false },
      ],
    });
    expect(d).toContain('Cameras do not cover the main entrances and parking.');
    expect(d).toContain('security cameras covering entrances and parking. Cost: [Fill in: quote]');
    expect(d).toContain('exterior lighting');
    expect(d).not.toContain('There is no written security');
    expect(d).toContain('recorded 1 security incident');
    expect(d).toContain('- suspicious activity: 1');
    expect(d).not.toContain('threat: 1');
  });
});

it('lets the admin credit lessons taught in person', () => {
  expect(MemberAdminPatchSchema.parse({ lessons: ['greeting'] })).toEqual({ lessons: ['greeting'] });
});
