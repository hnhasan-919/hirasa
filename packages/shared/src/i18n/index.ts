import en from './locales/en.json';
import ar from './locales/ar.json';
import ur from './locales/ur.json';
import bn from './locales/bn.json';
import so from './locales/so.json';
import fa from './locales/fa.json';
import tr from './locales/tr.json';
import bs from './locales/bs.json';
import fr from './locales/fr.json';
import es from './locales/es.json';
import id from './locales/id.json';
import sw from './locales/sw.json';
import ps from './locales/ps.json';

/**
 * status:
 *  - "source": the original text (English)
 *  - "review": translated, but a bilingual community member must check it before real use
 *  - "missing": not translated yet — falls back to English
 */
export const LANGUAGES = [
  { code: 'en', nativeName: 'English', dir: 'ltr', status: 'source' },
  { code: 'ar', nativeName: 'العربية', dir: 'rtl', status: 'review' },
  { code: 'ur', nativeName: 'اردو', dir: 'rtl', status: 'missing' },
  { code: 'bn', nativeName: 'বাংলা', dir: 'ltr', status: 'missing' },
  { code: 'so', nativeName: 'Soomaali', dir: 'ltr', status: 'missing' },
  { code: 'fa', nativeName: 'فارسی', dir: 'rtl', status: 'missing' },
  { code: 'tr', nativeName: 'Türkçe', dir: 'ltr', status: 'missing' },
  { code: 'bs', nativeName: 'Bosanski', dir: 'ltr', status: 'missing' },
  { code: 'fr', nativeName: 'Français', dir: 'ltr', status: 'missing' },
  { code: 'es', nativeName: 'Español', dir: 'ltr', status: 'missing' },
  { code: 'id', nativeName: 'Bahasa Indonesia', dir: 'ltr', status: 'missing' },
  { code: 'sw', nativeName: 'Kiswahili', dir: 'ltr', status: 'missing' },
  { code: 'ps', nativeName: 'پښتو', dir: 'rtl', status: 'missing' },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]['code'];

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

export const resources = {
  en: { translation: en },
  ar: { translation: ar },
  ur: { translation: ur },
  bn: { translation: bn },
  so: { translation: so },
  fa: { translation: fa },
  tr: { translation: tr },
  bs: { translation: bs },
  fr: { translation: fr },
  es: { translation: es },
  id: { translation: id },
  sw: { translation: sw },
  ps: { translation: ps },
} as const;

export function isSupportedLanguage(code: string | null | undefined): code is LanguageCode {
  return LANGUAGES.some((l) => l.code === code);
}

export function isRTL(code: string): boolean {
  return LANGUAGES.find((l) => l.code === code)?.dir === 'rtl';
}

/** Pick the best supported language from a list of device language codes. */
export function pickLanguage(deviceCodes: Array<string | null | undefined>): LanguageCode {
  for (const c of deviceCodes) {
    const base = c?.toLowerCase().split(/[-_]/)[0];
    if (isSupportedLanguage(base)) return base;
  }
  return DEFAULT_LANGUAGE;
}

export { en as englishStrings };
