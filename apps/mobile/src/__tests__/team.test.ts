import { buildServices, DEFAULT_SCHEDULE, type DayTimings, type Shift } from '@hirasa/shared';
import i18n from '@/lib/i18n';
import { reminderTime } from '@/lib/reminders';
import { myShifts, remindersFor, serviceTitle } from '@/lib/team';

const day: DayTimings = { date: '2027-02-27', hijriMonth: 9, hijriDay: 20, timings: { fajr: '05:40', dhuhr: '12:20', asr: '15:15', maghrib: '17:45', isha: '19:05' } };
const services = buildServices([day], DEFAULT_SCHEDULE);
const qadr = services.find((s) => s.kind === 'qadr')!;
const asr = services.find((s) => s.kind === 'asr')!;
const shifts: Shift[] = [
  { serviceId: qadr.id, post: 'Main entrance', memberId: 'me', memberName: 'Me' },
  { serviceId: qadr.id, post: 'Side entrance', memberId: 'p', memberName: 'Partner' },
  { serviceId: asr.id, post: 'Main entrance', memberId: 'me', memberName: 'Me' },
];

it('lists my upcoming shifts with partners, and drops ones that are over', () => {
  const morning = new Date(2027, 1, 27, 9, 0);
  expect(myShifts(services, shifts, 'me', morning).map((m) => [m.service.kind, m.partners])).toEqual([
    ['asr', []],
    ['qadr', ['Partner']],
  ]);
  const evening = new Date(2027, 1, 27, 18, 0); // Asr ended (2 h after 15:15)
  expect(myShifts(services, shifts, 'me', evening).map((m) => m.service.kind)).toEqual(['qadr']);
});

it('reminds 2 hours before each shift, and never for a time already passed', () => {
  expect(reminderTime(new Date(2027, 1, 27, 19, 5), new Date(2027, 1, 27, 12, 0))).toEqual(new Date(2027, 1, 27, 17, 5));
  expect(reminderTime(new Date(2027, 1, 27, 19, 5), new Date(2027, 1, 27, 18, 0))).toBeNull();
  const list = remindersFor(myShifts(services, shifts, 'me', new Date(2027, 1, 27, 16, 0)), i18n.t, new Date(2027, 1, 27, 16, 0));
  expect(list).toHaveLength(1); // Asr's reminder time has passed; Laylat al-Qadr's hasn't
  expect(list[0]).toMatchObject({ title: 'Your shift starts in 2 hours', body: 'Laylat al-Qadr night · Night 21 · Main entrance' });
});

it('names services, with the Ramadan night', () => {
  expect(serviceTitle(qadr, i18n.t)).toBe('Laylat al-Qadr night · Night 21');
  expect(serviceTitle({ ...asr, kind: 'custom', title: 'Youth class' }, i18n.t)).toBe('Youth class');
});
