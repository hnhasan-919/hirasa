import { DEMO_MEMBERS, localYMD, serviceStart, type Service, type Shift } from '@hirasa/shared';
import type { TFunction } from 'i18next';
import { reminderTime, type Reminder } from './reminders';

/** On the sample masjid, "me" is a local stand-in so a volunteer can try claiming without joining. */
export const SAMPLE_ME = 'me-sample';

/** A service stays on "my shifts" until 2 hours after it starts. */
const SERVICE_LENGTH = 2 * 60 * 60 * 1000;

export function serviceTitle(s: Service, t: TFunction): string {
  if (s.kind === 'custom') return s.title ?? t('kinds.custom');
  const base = t(`kinds.${s.kind}`);
  return s.night ? `${base} · ${t('schedule.night', { night: s.night })}` : base;
}

/** "Today", "Tomorrow", or the weekday and date. */
export function dayLabel(date: string, t: TFunction, lang: string, now = new Date()): string {
  if (date === localYMD(now)) return t('schedule.today');
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (date === localYMD(tomorrow)) return t('schedule.tomorrow');
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(lang, { weekday: 'long', month: 'short', day: 'numeric' });
}

/** Clock time in the reader's language, from "HH:MM". */
export function clock(time: string, lang: string): string {
  const [h, m] = time.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' });
}

export function isOver(s: Service, now = new Date()): boolean {
  return serviceStart(s).getTime() + SERVICE_LENGTH < now.getTime();
}

/** Sample shifts for the demo masjid: the high-risk services are partly filled by sample volunteers. */
export function demoShifts(services: Service[], posts: string[]): Shift[] {
  const [yusuf, amina] = DEMO_MEMBERS;
  const out: Shift[] = [];
  services
    .filter((s) => s.risk === 'high')
    .slice(0, 4)
    .forEach((s, i) => {
      out.push({ serviceId: s.id, post: posts[0], memberId: yusuf.id, memberName: yusuf.name });
      if (i < 2 && posts[1]) out.push({ serviceId: s.id, post: posts[1], memberId: amina.id, memberName: amina.name });
    });
  return out;
}

export type MyShift = { service: Service; shift: Shift; partners: string[] };

/** My shifts that haven't finished yet, soonest first, with who else is on duty. */
export function myShifts(services: Service[], shifts: Shift[], myId: string, now = new Date()): MyShift[] {
  const byId = new Map(services.map((s) => [s.id, s]));
  return shifts
    .filter((sh) => sh.memberId === myId)
    .map((shift) => ({ shift, service: byId.get(shift.serviceId) }))
    .filter((x): x is { shift: Shift; service: Service } => !!x.service && !isOver(x.service, now))
    .map(({ shift, service }) => ({
      shift,
      service,
      partners: shifts.filter((o) => o.serviceId === service.id && o.memberId !== myId).map((o) => o.memberName),
    }))
    .sort((a, b) => serviceStart(a.service).getTime() - serviceStart(b.service).getTime());
}

/** One reminder, 2 hours before each of my upcoming shifts. */
export function remindersFor(mine: MyShift[], t: TFunction, now = new Date()): Reminder[] {
  return mine.flatMap(({ service, shift }) => {
    const at = reminderTime(serviceStart(service), now);
    if (!at) return [];
    return [{ key: `hirasa-${service.id}`, at, title: t('schedule.reminderTitle'), body: t('schedule.reminderBody', { service: serviceTitle(service, t), post: shift.post }) }];
  });
}
