import { describe, expect, it } from 'vitest';
import { DEMO_MOSQUE } from './demo';
import { incidentTypeForReport, IncidentUploadSchema, MosqueInputSchema, newId, TeamCodeSchema } from './schemas';

describe('team codes', () => {
  it('accepts lower case, spaces and dashes, and normalizes to ABCD-EFGH', () => {
    expect(TeamCodeSchema.parse('abcd efgh')).toBe('ABCD-EFGH');
    expect(TeamCodeSchema.parse('ABCD-EFGH')).toBe('ABCD-EFGH');
  });
  it('rejects codes with look-alike letters or the wrong length', () => {
    expect(TeamCodeSchema.safeParse('ABCD-EFG0').success).toBe(false);
    expect(TeamCodeSchema.safeParse('ABC').success).toBe(false);
  });
});

describe('incident uploads', () => {
  const base = { id: newId('inc'), type: 'suspicious', source: 'report', description: 'Car parked by the side door for an hour', createdAt: new Date().toISOString() };
  it('accepts a real report', () => {
    expect(IncidentUploadSchema.safeParse({ ...base, practice: false }).success).toBe(true);
  });
  it('refuses practice records — they must never leave the phone', () => {
    expect(IncidentUploadSchema.safeParse({ ...base, practice: true }).success).toBe(false);
  });
});

it('files harassment as a threat and everything else as suspicious', () => {
  expect(incidentTypeForReport('harassment')).toBe('threat');
  expect(incidentTypeForReport('vehicle')).toBe('suspicious');
});

it('the demo mosque is valid setup input', () => {
  expect(MosqueInputSchema.safeParse(DEMO_MOSQUE).success).toBe(true);
});

it('newId is unique', () => {
  expect(new Set(Array.from({ length: 200 }, () => newId('x'))).size).toBe(200);
});
