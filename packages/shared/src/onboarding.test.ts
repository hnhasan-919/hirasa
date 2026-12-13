import { describe, expect, it } from 'vitest';
import { buildServices, DEFAULT_SCHEDULE, ScheduleSettingsSchema, type DayTimings } from './schedule';
import { cleanPhone, cleanWebsite, looseObject, normalizeTime, parseTimesFromText, timesFromObject } from './onboarding';

describe('normalizeTime', () => {
  it('reads 12-hour and 24-hour times, and guesses am/pm from the prayer', () => {
    expect(normalizeTime('5:30 AM')).toBe('05:30');
    expect(normalizeTime('5:30 pm')).toBe('17:30');
    expect(normalizeTime('12:15 PM')).toBe('12:15');
    expect(normalizeTime('17:05')).toBe('17:05');
    expect(normalizeTime('6:15', 'fajr')).toBe('06:15');
    expect(normalizeTime('1:30', 'dhuhr')).toBe('13:30');
    expect(normalizeTime('11:50', 'jumuah')).toBe('11:50');
    expect(normalizeTime('8:00', 'isha')).toBe('20:00');
    expect(normalizeTime('25:00')).toBeNull();
    expect(normalizeTime('soon')).toBeNull();
  });
});

describe('parseTimesFromText', () => {
  it('takes the iqamah (second) time when a page lists adhan and iqamah', () => {
    const page = `Prayer  Adhan  Iqamah
Fajr 5:45 AM 6:15 AM
Dhuhr 12:05 PM 1:30 PM
Asr 2:30 PM 3:15 PM
Maghrib 4:50 PM 4:55 PM
Isha 6:10 PM 7:30 PM
Jumu'ah 1:15 PM | 2:15 PM`;
    expect(parseTimesFromText(page)).toEqual({
      times: { fajr: '06:15', dhuhr: '13:30', asr: '15:15', maghrib: '16:55', isha: '19:30' },
      jumuah: '13:15',
    });
  });
  it('works with a single time per prayer and other spellings', () => {
    expect(parseTimesFromText('Zuhr: 1:30\nIshaa - 8:00').times).toEqual({ dhuhr: '13:30', isha: '20:00' });
    expect(parseTimesFromText('Welcome to our masjid').times).toEqual({});
  });
});

describe('structured output', () => {
  it('accepts an object or a JSON string, and drops bad times', () => {
    expect(looseObject('```json\n{"fajr":"6:00 AM"}\n```')).toEqual({ fajr: '6:00 AM' });
    expect(looseObject('not json')).toBeNull();
    expect(timesFromObject({ fajr: '6:00 AM', isha: 'after sunset', jumuah: '1:30 PM' })).toEqual({ times: { fajr: '06:00' }, jumuah: '13:30' });
  });
});

describe('cleanPhone', () => {
  it('keeps full numbers and refuses 911 and junk', () => {
    expect(cleanPhone('(555) 010-0000')).toBe('(555) 010-0000');
    expect(cleanPhone('+1 555 010 0000')).toBe('+1 555 010 0000');
    expect(cleanPhone('911')).toBeNull();
    expect(cleanPhone('1-911')).toBeNull();
    expect(cleanPhone('call us')).toBeNull();
    expect(cleanPhone('123')).toBeNull();
    expect(cleanPhone(undefined)).toBeNull();
  });
});

describe('cleanWebsite', () => {
  it('adds https and refuses private addresses', () => {
    expect(cleanWebsite('example.org/prayer')).toBe('https://example.org/prayer');
    expect(cleanWebsite('http://example.org')).toBe('http://example.org/');
    expect(cleanWebsite('localhost:3000')).toBeNull();
    expect(cleanWebsite('http://192.168.1.4')).toBeNull();
    expect(cleanWebsite('hello')).toBeNull();
    expect(cleanWebsite('')).toBeNull();
  });
});

it("the masjid's own iqamah times replace the calculated times on the schedule", () => {
  const day: DayTimings = { date: '2027-03-01', hijriMonth: 8, hijriDay: 22, timings: { fajr: '05:40', dhuhr: '12:20', asr: '15:15', maghrib: '17:45', isha: '19:05' } };
  const s = ScheduleSettingsSchema.parse({ iqamah: { fajr: '06:10', isha: '20:00' } });
  const times = Object.fromEntries(buildServices([day], s).map((x) => [x.kind, x.time]));
  expect(times).toMatchObject({ fajr: '06:10', dhuhr: '12:20', isha: '20:00' });
  expect(buildServices([day], DEFAULT_SCHEDULE).find((x) => x.kind === 'fajr')?.time).toBe('05:40');
});
