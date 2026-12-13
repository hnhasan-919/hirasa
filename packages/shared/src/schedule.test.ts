import { describe, expect, it } from 'vitest';
import { certStatus, DEMO_MEMBERS, LESSONS, MemberSchema, readyForShifts } from './people';
import { resources } from './i18n';
import {
  buildServices,
  coverage,
  DEFAULT_SCHEDULE,
  ramadanNightTonight,
  sampleDays,
  SERVICE_ID,
  ScheduleSettingsSchema,
  type DayTimings,
  type Shift,
} from './schedule';

const times = { fajr: '05:40', dhuhr: '12:20', asr: '15:15', maghrib: '17:45', isha: '19:05' };
const day = (date: string, hijriMonth: number, hijriDay: number): DayTimings => ({ date, hijriMonth, hijriDay, timings: times });

describe('buildServices', () => {
  it('makes the five daily prayers on an ordinary day', () => {
    const s = buildServices([day('2026-12-14', 6, 4)], DEFAULT_SCHEDULE); // a Monday
    expect(s.map((x) => x.kind)).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
    expect(s.every((x) => SERVICE_ID.test(x.id))).toBe(true);
  });

  it("puts Jumu'ah in place of Dhuhr on Friday, at high risk with 4 posts", () => {
    const s = buildServices([day('2026-12-18', 6, 8)], DEFAULT_SCHEDULE); // a Friday
    const j = s.find((x) => x.kind === 'jumuah')!;
    expect(j).toMatchObject({ id: '2026-12-18:jumuah', time: '12:20', risk: 'high', postsRequired: 4 });
    expect(s.some((x) => x.kind === 'dhuhr')).toBe(false);
    const fixed = buildServices([day('2026-12-18', 6, 8)], { ...DEFAULT_SCHEDULE, jumuahTime: '13:30' });
    expect(fixed.find((x) => x.kind === 'jumuah')?.time).toBe('13:30');
  });

  it('adds iftar and Tarawih in Ramadan, and marks the last ten nights as Laylat al-Qadr', () => {
    const days = [day('2027-02-07', 8, 29), day('2027-02-08', 9, 1), day('2027-02-27', 9, 20), day('2027-02-28', 9, 21)];
    // Note: only consecutive days are compared for "tomorrow"; build each pair separately.
    const eve = buildServices(days.slice(0, 2), DEFAULT_SCHEDULE);
    expect(eve.find((x) => x.date === '2027-02-07' && x.kind === 'tarawih')?.night).toBe(1); // first Tarawih is the night before 1 Ramadan
    expect(eve.some((x) => x.date === '2027-02-07' && x.kind === 'iftar')).toBe(false);
    expect(eve.some((x) => x.date === '2027-02-08' && x.kind === 'iftar')).toBe(true);
    const late = buildServices(days.slice(2), DEFAULT_SCHEDULE);
    expect(late.find((x) => x.date === '2027-02-27' && x.kind === 'qadr')).toMatchObject({ night: 21, risk: 'high' });
  });

  it('adds Eid prayers at the admin-set time', () => {
    const s = buildServices([day('2027-03-10', 10, 1), day('2027-05-17', 12, 10)], { ...DEFAULT_SCHEDULE, eidTime: '07:30' });
    expect(s.find((x) => x.kind === 'eidFitr')).toMatchObject({ time: '07:30', risk: 'high' });
    expect(s.find((x) => x.kind === 'eidAdha')).toMatchObject({ time: '07:30' });
  });

  it('respects Off, per-kind risk, one-off overrides and the number of posts', () => {
    const settings = ScheduleSettingsSchema.parse({ posts: ['Front', 'Back'], kindRisk: { fajr: 'off', isha: 'high' }, overrides: { '2026-12-14:asr': 'medium' } });
    const s = buildServices([day('2026-12-14', 6, 4)], settings);
    expect(s.some((x) => x.kind === 'fajr')).toBe(false);
    expect(s.find((x) => x.kind === 'isha')).toMatchObject({ risk: 'high', postsRequired: 2 }); // capped at 2 posts
    expect(s.find((x) => x.kind === 'asr')).toMatchObject({ risk: 'medium', postsRequired: 2 });
  });

  it('includes custom events on days in range, sorted by time', () => {
    const settings = ScheduleSettingsSchema.parse({ events: [{ id: 'ev-class', title: 'Youth class', date: '2026-12-14', time: '18:30', risk: 'low' }, { id: 'ev-later', title: 'Later', date: '2027-06-01', time: '10:00', risk: 'low' }] });
    const s = buildServices([day('2026-12-14', 6, 4)], settings);
    const ev = s.find((x) => x.kind === 'custom')!;
    expect(ev).toMatchObject({ id: '2026-12-14:ev-class', title: 'Youth class' });
    expect(s.map((x) => x.time)).toEqual([...s.map((x) => x.time)].sort());
    expect(s.filter((x) => x.kind === 'custom')).toHaveLength(1);
  });

  it('the sample week starts on night 21 of Ramadan', () => {
    const s = buildServices(sampleDays(new Date(2026, 11, 13)), DEFAULT_SCHEDULE);
    expect(s.find((x) => x.date === '2026-12-13' && x.kind === 'qadr')?.night).toBe(21);
  });
});

it('knows which Ramadan night starts this evening', () => {
  expect(ramadanNightTonight(day('2027-02-07', 8, 29), day('2027-02-08', 9, 1))).toBe(1);
  expect(ramadanNightTonight(day('2027-03-09', 9, 29), day('2027-03-10', 10, 1))).toBeNull();
  expect(ramadanNightTonight(day('2027-02-10', 9, 3))).toBe(4);
});

it('counts filled posts using the first posts in the list', () => {
  const [svc] = buildServices([day('2026-12-18', 6, 8)], DEFAULT_SCHEDULE).filter((x) => x.kind === 'jumuah');
  const shifts: Shift[] = [
    { serviceId: svc.id, post: 'Main entrance', memberId: 'a', memberName: 'A' },
    { serviceId: svc.id, post: 'Floater', memberId: 'b', memberName: 'B' }, // 5th post: doesn't count for a 4-post service
    { serviceId: 'other:fajr', post: 'Side entrance', memberId: 'c', memberName: 'C' },
  ];
  const c = coverage(svc, DEFAULT_SCHEDULE.posts, shifts);
  expect(c).toMatchObject({ filled: 1, required: 4, open: ['Side entrance', 'Parking lot', "Women's entrance"] });
});

describe('people and lessons', () => {
  it('a volunteer needs all three required lessons before shifts', () => {
    expect(readyForShifts(['greeting', 'reporting'])).toBe(false);
    expect(readyForShifts(['greeting', 'reporting', 'helpNow'])).toBe(true);
  });

  it('certifications show expired / expiring / valid', () => {
    expect(certStatus({ kind: 'cpr', expires: '2026-12-01' }, '2026-12-13')).toBe('expired');
    expect(certStatus({ kind: 'cpr', expires: '2027-01-15' }, '2026-12-13')).toBe('expiring');
    expect(certStatus({ kind: 'cpr', expires: '2027-09-01' }, '2026-12-13')).toBe('valid');
  });

  it('sample volunteers are valid and clearly labelled', () => {
    for (const m of DEMO_MEMBERS) {
      expect(MemberSchema.parse(m).sample).toBe(true);
      expect(m.name).toMatch(/\(sample\)$/);
    }
  });

  it('every lesson has its text, and each quiz answer points at a real option, in every reviewed language', () => {
    for (const lang of ['en', 'ar'] as const) {
      const all = (resources[lang].translation as any).lessons;
      for (const l of LESSONS) {
        const tr = all[l.id];
        expect(tr.sections, `${lang}:${l.id}`).toHaveLength(l.sections);
        expect(tr.quiz).toHaveLength(l.answers.length);
        tr.quiz.forEach((q: { options: string[] }, i: number) => {
          expect(q.options).toHaveLength(3);
          expect(q.options[l.answers[i]]).toBeTruthy();
        });
      }
    }
  });

  it('English lesson answers say the safe thing (spot-check the answer key)', () => {
    const en = (resources.en.translation as any).lessons;
    const answer = (id: string, i: number) => en[id].quiz[i].options[LESSONS.find((l) => l.id === id)!.answers[i]];
    expect(answer('greeting', 0)).toMatch(/Greet them warmly/);
    expect(answer('reporting', 1)).toMatch(/Don't touch it/);
    expect(answer('reporting', 2)).toMatch(/Help now/);
    expect(answer('helpNow', 0)).toMatch(/you press call/);
    expect(answer('helpNow', 2)).toMatch(/Nothing dials/);
  });
});

it("until the admin edits them, posts are the masjid's entrances plus a floater", async () => {
  const { scheduleFor } = await import('./schedule');
  expect(scheduleFor(null, ['Front door', 'Back door']).posts).toEqual(['Front door', 'Back door', 'Floater']);
  expect(scheduleFor({ posts: ['Gate'] }, ['Front door']).posts).toEqual(['Gate']);
  expect(scheduleFor({}, ['Floater']).posts).toEqual(['Floater']);
});
