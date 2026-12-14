import { DEMO_CONTACTS, DEMO_MOSQUE } from '@hirasa/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as createMosque, PUT as updateMosque } from '@/app/api/mosques/route';
import { GET as getTeam } from '@/app/api/team/route';
import { POST as emailReport } from '@/app/api/incidents/[id]/email/route';
import { parseFrom } from './email';
import { memoryStore, setStore } from './store';

// A fictional masjid; example.org addresses are reserved for examples.
const { id: _id, sample: _s, ...mosqueInput } = DEMO_MOSQUE;
const req = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request('http://test/api', { method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) }) as never;
const PDF = btoa('%PDF-1.4 test report');
const report = (extra: object = {}) => ({ pdf: PDF, subject: 'Incident report: Masjid An-Noor', text: 'Attached.', ...extra });

async function register(adminEmail?: string) {
  const res = await createMosque(req('POST', { mosque: mosqueInput, contacts: DEMO_CONTACTS, adminEmail }));
  expect(res.status).toBe(201);
  return (await res.json()) as { teamCode: string; adminKey: string };
}

const sent = vi.fn();
beforeEach(() => {
  setStore(memoryStore());
  sent.mockReset();
  vi.stubEnv('RESEND_API_KEY', 'test-key');
  vi.stubEnv('BREVO_API_KEY', '');
  vi.stubEnv('EMAIL_FROM', '');
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    sent(url, JSON.parse(String(init.body)), init.headers);
    return new Response('{}', { status: 200 });
  }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('emailing incident reports', () => {
  it('sends the PDF to the admin email saved at setup, and only there', async () => {
    const { adminKey } = await register('Admin@Example.org');
    // An address in the request is ignored: the server always uses the saved one.
    const res = await emailReport(req('POST', report({ to: 'someone@example.com' }), { 'x-admin-key': adminKey }), ctx('inc-abc-123'));
    expect(await res.json()).toEqual({ sent: true });
    expect(sent).toHaveBeenCalledTimes(1);
    const [url, body] = sent.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(body.to).toEqual(['admin@example.org']);
    expect(body.subject).toBe('Incident report: Masjid An-Noor');
    expect(body.attachments).toEqual([{ filename: 'hirasa-inc-abc-123.pdf', content: PDF }]);
  });

  it('volunteers never receive the admin email, and cannot send reports', async () => {
    const { teamCode } = await register('admin@example.org');
    const team = await (await getTeam(req('GET', undefined, { 'x-team-code': teamCode }))).json();
    expect(JSON.stringify(team)).not.toContain('admin@example.org');
    expect((await emailReport(req('POST', report(), { 'x-team-code': teamCode }), ctx('inc-1'))).status).toBe(403);
    expect(sent).not.toHaveBeenCalled();
  });

  it('says calmly when there is no email yet, then works once the admin adds one', async () => {
    const { adminKey } = await register();
    expect(await (await emailReport(req('POST', report(), { 'x-admin-key': adminKey }), ctx('inc-1'))).json()).toEqual({ sent: false, reason: 'noEmail' });
    await updateMosque(req('PUT', { mosque: mosqueInput, contacts: [], adminEmail: 'admin@example.org' }, { 'x-admin-key': adminKey }));
    expect(await (await emailReport(req('POST', report(), { 'x-admin-key': adminKey }), ctx('inc-1'))).json()).toEqual({ sent: true });
  });

  it('without an email service key, nothing is sent', async () => {
    vi.stubEnv('RESEND_API_KEY', '');
    const { adminKey } = await register('admin@example.org');
    expect(await (await emailReport(req('POST', report(), { 'x-admin-key': adminKey }), ctx('inc-1'))).json()).toEqual({ sent: false, reason: 'emailNotSetUp' });
    expect(sent).not.toHaveBeenCalled();
  });

  it('only accepts a PDF, and rejects a bad setup email', async () => {
    const { adminKey } = await register('admin@example.org');
    expect((await emailReport(req('POST', report({ pdf: btoa('<html>not a pdf</html>') }), { 'x-admin-key': adminKey }), ctx('inc-1'))).status).toBe(400);
    expect((await createMosque(req('POST', { mosque: mosqueInput, contacts: [], adminEmail: 'not-an-email' }))).status).toBe(400);
  });

  it('with a Brevo key, sends through Brevo from the verified sender', async () => {
    vi.stubEnv('BREVO_API_KEY', 'brevo-test-key');
    vi.stubEnv('EMAIL_FROM', 'Hirasa Reports <reports.hirasa@example.org>');
    const { adminKey } = await register('admin@example.org');
    expect(await (await emailReport(req('POST', report(), { 'x-admin-key': adminKey }), ctx('inc-9'))).json()).toEqual({ sent: true });
    const [url, body, headers] = sent.mock.calls[0];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(headers).toMatchObject({ 'api-key': 'brevo-test-key' });
    expect(body).toMatchObject({
      sender: { name: 'Hirasa Reports', email: 'reports.hirasa@example.org' },
      to: [{ email: 'admin@example.org' }],
      subject: 'Incident report: Masjid An-Noor',
      attachment: [{ name: 'hirasa-inc-9.pdf', content: PDF }],
    });
  });

  it('Brevo without a sender address counts as not set up, and sends nothing', async () => {
    vi.stubEnv('BREVO_API_KEY', 'brevo-test-key');
    const { adminKey } = await register('admin@example.org');
    expect(await (await emailReport(req('POST', report(), { 'x-admin-key': adminKey }), ctx('inc-1'))).json()).toEqual({ sent: false, reason: 'emailNotSetUp' });
    expect(sent).not.toHaveBeenCalled();
  });

  it('a refused send is reported as a server problem', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 401 })));
    const { adminKey } = await register('admin@example.org');
    expect((await emailReport(req('POST', report(), { 'x-admin-key': adminKey }), ctx('inc-1'))).status).toBe(502);
  });
});

it('reads sender addresses with or without a name', () => {
  expect(parseFrom('Hirasa <a.b@example.org>')).toEqual({ name: 'Hirasa', email: 'a.b@example.org' });
  expect(parseFrom('a.b@example.org')).toEqual({ email: 'a.b@example.org' });
  expect(parseFrom('')).toBeNull();
  expect(parseFrom('not an address')).toBeNull();
});
