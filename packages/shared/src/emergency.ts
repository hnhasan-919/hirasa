import type { IncidentType } from './schemas';

export const EMERGENCY_NUMBER = '911';

export type HelpNowPlan = {
  type: IncidentType;
  practice: boolean;
  /** Number to open in the phone's own dialer. Always null in practice mode. */
  dialNumber: string | null;
  /** Who gets an alert. Practice alerts stay inside the mosque team and are labelled practice. */
  alert: { audience: 'team-and-admins'; practice: boolean };
  /** What screen comes next. */
  next: 'call' | 'threat-form';
  /** May anyone outside the mosque be contacted (911, SMS, push to congregants)? */
  contactsOutsideMosque: boolean;
};

/**
 * The single source of truth for what "Help now" does.
 * Safety rule: in practice mode this never returns a number to dial
 * and never allows contact outside the mosque.
 */
export function planHelpNow(input: {
  type: IncidentType;
  practice: boolean;
  /** For "we received a threat": the user said someone is in danger right now. */
  immediateDanger?: boolean;
}): HelpNowPlan {
  const { type, practice, immediateDanger = false } = input;
  const needs911 = type !== 'threat' || immediateDanger;
  return {
    type,
    practice,
    dialNumber: needs911 && !practice ? EMERGENCY_NUMBER : null,
    alert: { audience: 'team-and-admins', practice },
    next: needs911 ? 'call' : 'threat-form',
    contactsOutsideMosque: !practice,
  };
}

/** Builds a tel: URL. Refuses to build one in practice mode. */
export function telUrl(number: string, opts: { practice: boolean }): string | null {
  if (opts.practice) return null;
  const clean = number.replace(/[^\d+]/g, '');
  if (!clean) return null;
  return `tel:${clean}`;
}

export type CallScriptInput = {
  mosqueName: string;
  address: string;
  crossStreet?: string;
  entrance: string;
  headcount: number;
  what: string;
};

/** Returns the "What to say" lines as translation keys + values, so each app can render them in any language. */
export function callScriptLines(i: CallScriptInput): Array<{ key: string; values: Record<string, string | number> }> {
  const lines: Array<{ key: string; values: Record<string, string | number> }> = [
    { key: 'call.scriptMosque', values: { mosque: i.mosqueName } },
    { key: 'call.scriptAddress', values: { address: i.address } },
  ];
  if (i.crossStreet) lines.push({ key: 'call.scriptCrossStreet', values: { crossStreet: i.crossStreet } });
  lines.push(
    { key: 'call.scriptEntrance', values: { entrance: i.entrance } },
    { key: 'call.scriptHeadcount', values: { count: i.headcount } },
    { key: 'call.scriptWhat', values: { what: i.what } },
  );
  return lines;
}
