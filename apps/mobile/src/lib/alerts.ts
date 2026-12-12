import type { HelpNowPlan } from '@hirasa/shared';

export type TeamAlert = { id: string; type: HelpNowPlan['type']; practice: boolean; at: string; entrance?: string };

/**
 * Phase 1: alerts are recorded on this device only (demo mode).
 * Later phases send push/SMS through the web API — and only when plan.contactsOutsideMosque allows it.
 */
const listeners = new Set<(a: TeamAlert) => void>();
export const sentAlerts: TeamAlert[] = [];

export function sendTeamAlert(plan: HelpNowPlan, entrance?: string): TeamAlert {
  const alert: TeamAlert = {
    id: `alert-${Date.now()}`,
    type: plan.type,
    practice: plan.practice,
    at: new Date().toISOString(),
    entrance,
  };
  sentAlerts.unshift(alert);
  listeners.forEach((l) => l(alert));
  return alert;
}

export function onTeamAlert(fn: (a: TeamAlert) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
