import { z } from 'zod';
import { ContactKindSchema } from './schemas';

/**
 * Masjid onboarding helpers: prayer times read from the masjid's website,
 * and contacts suggested from a web search. Everything here is checked by the admin before it's saved.
 */

export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type Prayer = (typeof PRAYERS)[number];

const HHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const PrayerTimesSchema = z.object({ fajr: HHMM.optional(), dhuhr: HHMM.optional(), asr: HHMM.optional(), maghrib: HHMM.optional(), isha: HHMM.optional() });
export type PrayerTimes = z.infer<typeof PrayerTimesSchema>;

export const WebsiteTimesSchema = z.object({ times: PrayerTimesSchema, jumuah: HHMM.optional(), source: z.string().url() });
export type WebsiteTimes = z.infer<typeof WebsiteTimesSchema>;

/** The contacts Hirasa looks up for a new masjid, in the order the admin sees them. */
export const SUGGEST_KINDS = ['police', 'hospital', 'cair', 'fire', 'fbi'] as const;
export type SuggestKind = (typeof SUGGEST_KINDS)[number];

export const SuggestionSchema = z.object({
  kind: ContactKindSchema,
  name: z.string().trim().min(1).max(120),
  address: z.string().trim().max(200).optional(),
  website: z.string().url().max(300).optional(),
  source: z.string().url().max(500).optional(),
});
export type Suggestion = z.infer<typeof SuggestionSchema>;

export const ContactDetailsSchema = SuggestionSchema.extend({
  phone: z.string().max(25).optional(),
  email: z.string().email().max(120).optional(),
});
export type ContactDetails = z.infer<typeof ContactDetailsSchema>;

/**
 * Cleans a phone number found on the web. Returns null for anything that doesn't look like a full number,
 * and for 911: these contacts are for calls after an emergency, and 911 is already built in.
 */
export function cleanPhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!/^[0-9+()\-\s.]{7,25}$/.test(s)) return null;
  const digits = s.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  if (digits === '911' || /^1?911$/.test(digits)) return null;
  return s.replace(/\s+/g, ' ');
}

/** "5:30 PM", "17:30", "5.30pm" → "17:30". Without am/pm, guesses from the prayer (only Fajr is in the morning). */
export function normalizeTime(raw: string, prayer?: Prayer | 'jumuah'): string | null {
  const m = raw.trim().toLowerCase().match(/^(\d{1,2})[:.](\d{2})\s*(a\.?m\.?|p\.?m\.?)?$/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  const ap = m[3]?.[0];
  if (ap === 'p' && h < 12) h += 12;
  else if (ap === 'a' && h === 12) h = 0;
  else if (!ap && h < 12 && prayer && prayer !== 'fajr') {
    // Dhuhr / Jumu'ah at 11:xx stays morning; 12:xx is already noon; 1:00 and later are afternoon.
    if (!((prayer === 'dhuhr' || prayer === 'jumuah') && h === 11)) h += 12;
  }
  if (h > 23) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

const NAMES: Record<Prayer | 'jumuah', RegExp> = {
  fajr: /\b(fajr|fajar|subh|sobh)\b/i,
  dhuhr: /\b(dhuhr|zuhr|duhr|zuhur|dhuhur|thuhr)\b/i,
  asr: /\b(asr|asar)\b/i,
  maghrib: /\b(maghrib|magrib)\b/i,
  isha: /\b(isha|ishaa|esha|isha'a)\b/i,
  jumuah: /\b(jumu'?ah|jumm?ah|juma|jummah|friday prayer|khutbah)\b/i,
};
const TIME = /\b\d{1,2}[:.]\d{2}\s*(?:a\.?m\.?|p\.?m\.?)?/gi;

/**
 * Reads prayer times from a web page's text. Masjid pages often list two times per prayer
 * (adhan, then iqamah); the congregation time is what matters for volunteers, so the second one wins.
 */
export function parseTimesFromText(text: string): { times: PrayerTimes; jumuah?: string } {
  const times: PrayerTimes = {};
  let jumuah: string | undefined;
  for (const line of text.split(/\n|\|/)) {
    for (const key of Object.keys(NAMES) as Array<Prayer | 'jumuah'>) {
      const at = line.search(NAMES[key]);
      if (at < 0) continue;
      const found = [...line.slice(at, at + 80).matchAll(TIME)].map((m) => normalizeTime(m[0], key)).filter((x): x is string => !!x);
      if (!found.length) continue;
      const pick = found.length >= 2 ? found[1] : found[0];
      if (key === 'jumuah') jumuah ??= found[0];
      else times[key] ??= pick;
    }
  }
  return jumuah ? { times, jumuah } : { times };
}

/** Structured output from a summarizer can come back as an object or a JSON string. */
export function looseObject(v: unknown): Record<string, unknown> | null {
  if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>;
  if (typeof v === 'string') {
    const s = v.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
    try {
      const o = JSON.parse(s);
      return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
    } catch {
      return null;
    }
  }
  return null;
}

/** Keeps only valid times from structured output, normalizing "5:30 AM" style values. */
export function timesFromObject(o: Record<string, unknown> | null): { times: PrayerTimes; jumuah?: string } {
  const times: PrayerTimes = {};
  let jumuah: string | undefined;
  if (!o) return { times };
  for (const p of PRAYERS) {
    const v = o[p];
    const t = typeof v === 'string' ? normalizeTime(v, p) : null;
    if (t) times[p] = t;
  }
  if (typeof o.jumuah === 'string') jumuah = normalizeTime(o.jumuah, 'jumuah') ?? undefined;
  return jumuah ? { times, jumuah } : { times };
}

/** A web address an admin pasted: adds https:// if missing; null if it isn't a public web address. */
export function cleanWebsite(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return null;
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(u.hostname) || u.hostname.endsWith('.local')) return null;
    return u.toString();
  } catch {
    return null;
  }
}
