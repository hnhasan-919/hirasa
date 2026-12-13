import { describe, expect, it } from 'vitest';
import { aladhanUrl, CalendarQuery, calendarUrls, parseAladhan, parseCalendar, pickDays, PrayerTimesQuery } from './aladhan';

describe('AlAdhan helpers', () => {
  it('builds a timings-by-address URL with the method and date', () => {
    const q = PrayerTimesQuery.parse({ address: '123 Sample Street, Springfield', method: '2', date: '01-03-2027' });
    const url = new URL(aladhanUrl(q));
    expect(url.pathname).toBe('/v1/timingsByAddress/01-03-2027');
    expect(url.searchParams.get('address')).toBe('123 Sample Street, Springfield');
    expect(url.searchParams.get('method')).toBe('2');
  });

  it('prefers coordinates when given', () => {
    const q = PrayerTimesQuery.parse({ latitude: '43.04', longitude: '-87.91', address: 'ignored street' });
    const url = new URL(aladhanUrl(q, new Date(Date.UTC(2027, 2, 1))));
    expect(url.pathname).toBe('/v1/timings/01-03-2027');
    expect(url.searchParams.get('latitude')).toBe('43.04');
    expect(url.searchParams.get('address')).toBeNull();
  });

  it('needs coordinates or an address', () => {
    expect(PrayerTimesQuery.safeParse({ latitude: '43' }).success).toBe(false);
    expect(PrayerTimesQuery.safeParse({}).success).toBe(false);
  });

  it('rejects a bad date', () => {
    expect(PrayerTimesQuery.safeParse({ address: 'abc street', date: '2027-03-01' }).success).toBe(false);
  });

  it('parses the five prayers and flags Ramadan', () => {
    const parsed = parseAladhan({
      data: {
        timings: { Fajr: '05:01', Sunrise: '06:20', Dhuhr: '12:10', Asr: '15:30', Maghrib: '18:01', Isha: '19:20' },
        date: { gregorian: { date: '01-03-2027' }, hijri: { date: '22-09-1448', month: { number: 9, en: 'Ramaḍān' }, year: '1448' } },
      },
    });
    expect(parsed.isRamadan).toBe(true);
    expect(Object.keys(parsed.timings)).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
  });
});

describe('AlAdhan calendar (for the schedule)', () => {
  const dayJson = (d: string, hd: string, hm: number) => ({
    timings: { Fajr: '05:53 (EST)', Sunrise: '07:07 (EST)', Dhuhr: '12:22 (EST)', Asr: '15:13 (EST)', Maghrib: '17:37 (EST)', Isha: '18:52 (EST)' },
    date: { gregorian: { date: d, format: 'DD-MM-YYYY' }, hijri: { date: `${hd}-0${hm}-1448`, day: hd, month: { number: hm, en: 'Ramaḍān', days: 29 } } },
  });

  it('asks for one or two month calendars, by coordinates or address', () => {
    expect(calendarUrls(CalendarQuery.parse({ latitude: '38.9', longitude: '-77', from: '2027-02-10', days: '7' }))).toEqual([
      'https://api.aladhan.com/v1/calendar/2027/2?latitude=38.9&longitude=-77&method=2',
    ]);
    const two = calendarUrls(CalendarQuery.parse({ address: '1 Example Road, Testville', from: '2027-02-25', days: '7', method: '3' }));
    expect(two.map((u) => new URL(u).pathname)).toEqual(['/v1/calendarByAddress/2027/2', '/v1/calendarByAddress/2027/3']);
    expect(new URL(two[0]).searchParams.get('method')).toBe('3');
  });

  it('turns AlAdhan days into Hirasa days, dropping the time zone label', () => {
    const days = parseCalendar({ code: 200, data: [dayJson('07-02-2027', '29', 8), dayJson('08-02-2027', '1', 9)] });
    expect(days[1]).toEqual({ date: '2027-02-08', hijriDay: 1, hijriMonth: 9, timings: { fajr: '05:53', dhuhr: '12:22', asr: '15:13', maghrib: '17:37', isha: '18:52' } });
    expect(pickDays(days, '2027-02-08', 7).map((d) => d.date)).toEqual(['2027-02-08']);
  });
});
