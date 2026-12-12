import { describe, expect, it } from 'vitest';
import { resources, pickLanguage, isRTL, LANGUAGES } from './i18n';

function keys(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe('translations', () => {
  const enKeys = keys(resources.en.translation).sort();

  it('every reviewed language has exactly the English keys', () => {
    for (const lang of LANGUAGES.filter((l) => l.status !== 'missing')) {
      expect(keys(resources[lang.code].translation).sort(), lang.code).toEqual(enKeys);
    }
  });

  it('keeps {{placeholders}} intact in every translation', () => {
    const en = resources.en.translation as Record<string, any>;
    for (const lang of LANGUAGES.filter((l) => l.status !== 'missing')) {
      const tr = resources[lang.code].translation as Record<string, any>;
      for (const k of enKeys) {
        const get = (o: any) => k.split('.').reduce((a, p) => a?.[p], o) as string;
        const ph = (s: string) => (s.match(/{{\w+}}/g) ?? []).sort();
        expect(ph(get(tr)), `${lang.code}:${k}`).toEqual(ph(get(en)));
      }
    }
  });

  it('picks a supported device language and knows RTL', () => {
    expect(pickLanguage(['ar-EG'])).toBe('ar');
    expect(pickLanguage(['de-DE', 'ur-PK'])).toBe('ur');
    expect(pickLanguage(['de'])).toBe('en');
    expect(isRTL('ar') && isRTL('ur') && isRTL('fa') && isRTL('ps')).toBe(true);
    expect(isRTL('en')).toBe(false);
  });
});
