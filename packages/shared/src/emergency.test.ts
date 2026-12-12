import { describe, expect, it } from 'vitest';
import { planHelpNow, telUrl, INCIDENT_TYPES, callScriptLines } from './index';

describe('Help now — practice mode safety', () => {
  for (const type of INCIDENT_TYPES) {
    for (const immediateDanger of [true, false]) {
      it(`never dials or contacts outside the mosque in practice (${type}, danger=${immediateDanger})`, () => {
        const plan = planHelpNow({ type, practice: true, immediateDanger });
        expect(plan.dialNumber).toBeNull();
        expect(plan.contactsOutsideMosque).toBe(false);
        expect(plan.alert.practice).toBe(true);
      });
    }
  }

  it('telUrl refuses to build a dial link in practice mode', () => {
    expect(telUrl('911', { practice: true })).toBeNull();
  });
});

describe('Help now — live mode', () => {
  it.each(['armed', 'medical', 'suspicious', 'fire'] as const)('%s dials 911 through the phone dialer', (type) => {
    const plan = planHelpNow({ type, practice: false });
    expect(plan.dialNumber).toBe('911');
    expect(plan.next).toBe('call');
    expect(telUrl(plan.dialNumber!, { practice: false })).toBe('tel:911');
  });

  it('a threat received skips 911 unless someone is in danger now', () => {
    expect(planHelpNow({ type: 'threat', practice: false })).toMatchObject({ dialNumber: null, next: 'threat-form' });
    expect(planHelpNow({ type: 'threat', practice: false, immediateDanger: true })).toMatchObject({ dialNumber: '911', next: 'call' });
  });
});

describe('call script', () => {
  it('includes the cross street only when known', () => {
    const base = { mosqueName: 'M', address: 'A', entrance: 'E', headcount: 10, what: 'W' };
    expect(callScriptLines(base).map((l) => l.key)).not.toContain('call.scriptCrossStreet');
    expect(callScriptLines({ ...base, crossStreet: 'X' }).map((l) => l.key)).toContain('call.scriptCrossStreet');
  });
});
