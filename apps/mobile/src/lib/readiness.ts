import type { Href } from 'expo-router';
import { coverage, localYMD, readiness, type ReadinessItemId } from '@hirasa/shared';
import { useApp } from './app-state';
import { isOver } from './team';

/** Where each readiness item's "do this next" button goes. */
export const READINESS_ACTION: Record<ReadinessItemId, Href> = {
  setup: '/setup',
  contacts: '/manage-contacts',
  team: '/setup?step=invite',
  training: '/teach',
  coverage: '/schedule',
  certs: '/people',
  assessment: '/assessment',
};

/** The masjid's readiness score, from what's on this phone right now. */
export function useReadiness() {
  const { usingSample, contacts, members, services, schedule, shifts, assessment } = useApp();
  const cov = services
    .filter((s) => !isOver(s))
    .map((s) => coverage(s, schedule.posts, shifts))
    .reduce((a, c) => ({ filled: a.filled + c.filled, required: a.required + c.required }), { filled: 0, required: 0 });
  const r = readiness({ usingSample, contacts, members, coverage: cov, assessment, today: localYMD(new Date()) });
  // Biggest gaps first.
  // Setting up the masjid comes first; after that, the biggest gaps first.
  const gap = (i: (typeof r.items)[number]) => (i.id === 'setup' ? Infinity : i.max - i.points);
  const todo = r.items.filter((i) => i.points < i.max).sort((a, b) => gap(b) - gap(a));
  return { ...r, todo, usingSample };
}
