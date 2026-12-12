import { describe, expect, it } from 'vitest';
import { aladhanUrl, parseAladhan, PrayerTimesQuery } from './aladhan';

describe('AlAdhan helpers', () => {
  it('builds a timings-by-address URL with the method and date', () => {
    const q = PrayerTimesQuery.parse({ address: '123 Sample Street, Springfield', method: '2', date: '01-03-2027' });
    const url = new URL(aladhanUrl(q));
    expect(url.pathname).toBe('/v1/timingsByAddress/01-03-2027');
    expect(url.searchParams.get('address')).toBe('123 Sample Street, Springfield');
    expect(url.searchParams.get('method')).toBe('2');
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
