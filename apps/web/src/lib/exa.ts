import {
  cleanPhone,
  looseObject,
  parseTimesFromText,
  timesFromObject,
  type ContactDetails,
  type Mosque,
  type PrayerTimes,
  type Suggestion,
  type SuggestKind,
  SUGGEST_KINDS,
} from '@hirasa/shared';

/**
 * Exa web search (https://exa.ai), used only during masjid setup:
 *  - read prayer times from the masjid's own website
 *  - suggest nearby contacts (police, hospital, CAIR, fire, FBI), then fill in their details
 * Needs EXA_API_KEY. The admin checks every result before it's saved.
 */
const EXA = 'https://api.exa.ai';

export function exaConfigured(): boolean {
  return !!process.env.EXA_API_KEY;
}

export class ExaError extends Error {}

async function exa(path: '/search' | '/contents', body: unknown): Promise<Record<string, unknown>> {
  const key = process.env.EXA_API_KEY;
  if (!key) throw new ExaError('not configured');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    const res = await fetch(`${EXA}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new ExaError(`Exa ${path} ${res.status}`);
    return (await res.json()) as Record<string, unknown>;
  } catch (e) {
    throw e instanceof ExaError ? e : new ExaError(String(e));
  } finally {
    clearTimeout(timer);
  }
}

const TIMES_SCHEMA = {
  type: 'object',
  properties: {
    fajr: { type: 'string', description: 'Fajr iqamah (congregation) time, like 6:15 AM' },
    dhuhr: { type: 'string', description: 'Dhuhr / Zuhr iqamah time' },
    asr: { type: 'string', description: 'Asr iqamah time' },
    maghrib: { type: 'string', description: 'Maghrib iqamah time' },
    isha: { type: 'string', description: 'Isha iqamah time' },
    jumuah: { type: 'string', description: "First Jumu'ah (Friday) prayer or khutbah time" },
  },
};

/** Reads the masjid's prayer times from its website. Iqamah times are preferred over adhan times. */
export async function readPrayerTimes(url: string): Promise<{ times: PrayerTimes; jumuah?: string; source: string }> {
  const r = await exa('/contents', {
    urls: [url],
    maxAgeHours: 24,
    text: { maxCharacters: 20000 },
    summary: {
      query: "This masjid's daily prayer times. For each prayer give the iqamah (congregation) time if listed, otherwise the adhan time. Leave out any prayer that isn't on the page.",
      schema: TIMES_SCHEMA,
    },
  });
  const result = (Array.isArray(r.results) ? r.results[0] : null) as Record<string, unknown> | null;
  if (!result) return { times: {}, source: url };
  const fromSummary = timesFromObject(looseObject(result.summary));
  const fromText = typeof result.text === 'string' ? parseTimesFromText(result.text) : { times: {} as PrayerTimes };
  return {
    // What the page itself says wins; the summary fills any gaps.
    times: { ...fromSummary.times, ...fromText.times },
    jumuah: fromText.jumuah ?? fromSummary.jumuah,
    source: typeof result.url === 'string' ? result.url : url,
  };
}

const WHAT: Record<SuggestKind, string> = {
  police: 'the local police department or sheriff whose area includes',
  hospital: 'the nearest hospital with a 24-hour emergency department to',
  cair: 'the CAIR (Council on American-Islamic Relations) chapter that serves the area of',
  fire: 'the local fire department that serves',
  fbi: 'the FBI field office whose territory includes',
};

const PLACE_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string', description: 'Official name of the organization' },
    address: { type: 'string', description: 'Street address of its office' },
    website: { type: 'string', description: 'Its official website' },
  },
  required: ['name'],
  additionalProperties: false,
};

function where(m: Pick<Mosque, 'address' | 'latitude' | 'longitude'>): string {
  const coords = m.latitude != null && m.longitude != null ? ` (near latitude ${m.latitude}, longitude ${m.longitude})` : '';
  return `${m.address}${coords}`;
}

function url(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  try {
    const u = new URL(v.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

function text(v: unknown, max: number): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;
}

/** The first page Exa cites for its answer, so the admin can see where it came from. */
function citation(r: Record<string, unknown>): string | undefined {
  const out = r.output as { grounding?: Array<{ citations?: Array<{ url?: string }> }> } | undefined;
  for (const g of out?.grounding ?? []) for (const c of g.citations ?? []) if (url(c.url)) return url(c.url);
  const first = Array.isArray(r.results) ? (r.results[0] as { url?: string } | undefined) : undefined;
  return url(first?.url);
}

/** One suggestion per kind of contact, for the masjid's location. Kinds with nothing found are left out. */
export async function suggestContacts(m: Pick<Mosque, 'address' | 'latitude' | 'longitude'>): Promise<Suggestion[]> {
  const found = await Promise.all(
    SUGGEST_KINDS.map(async (kind): Promise<Suggestion | null> => {
      try {
        const r = await exa('/search', {
          query: `Find ${WHAT[kind]} ${where(m)}.`,
          type: 'auto',
          numResults: 5,
          outputSchema: PLACE_SCHEMA,
        });
        const o = looseObject((r.output as { content?: unknown } | undefined)?.content);
        const name = text(o?.name, 120);
        if (!name) return null;
        return { kind, name, address: text(o?.address, 200), website: url(o?.website), source: citation(r) };
      } catch {
        return null;
      }
    }),
  );
  return found.filter((s): s is Suggestion => !!s);
}

const DETAILS_SCHEMA = {
  type: 'object',
  properties: {
    phone: { type: 'string', description: 'Main phone number. For police and fire, the NON-emergency number, never 911.' },
    address: { type: 'string', description: 'Street address' },
    website: { type: 'string', description: 'Official website' },
    email: { type: 'string', description: 'Public contact email, if listed' },
  },
  additionalProperties: false,
};

/** Phone, address and website for contacts the admin confirmed. Anything that doesn't check out is left empty. */
export async function contactDetails(items: Suggestion[]): Promise<ContactDetails[]> {
  return Promise.all(
    items.map(async (s): Promise<ContactDetails> => {
      try {
        const which = s.kind === 'police' || s.kind === 'fire' ? 'non-emergency phone number' : 'main phone number';
        const r = await exa('/search', {
          query: `${s.name}${s.address ? `, ${s.address}` : ''}: ${which}, address and website`,
          type: 'auto',
          numResults: 5,
          outputSchema: DETAILS_SCHEMA,
        });
        const o = looseObject((r.output as { content?: unknown } | undefined)?.content);
        const email = text(o?.email, 120);
        return {
          ...s,
          phone: cleanPhone(o?.phone) ?? undefined,
          address: text(o?.address, 200) ?? s.address,
          website: url(o?.website) ?? s.website,
          email: email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined,
          source: citation(r) ?? s.source,
        };
      } catch {
        return s;
      }
    }),
  );
}
