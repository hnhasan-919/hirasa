/**
 * Sends email through Brevo (https://brevo.com) or Resend (https://resend.com), whichever has a key.
 * If both are set, Brevo is used.
 *
 * Brevo:  BREVO_API_KEY, and EMAIL_FROM = a sender address you verified in Brevo
 *         (e.g. "Hirasa <yourmasjid.hirasa@gmail.com>" or just the address). Required for Brevo.
 * Resend: RESEND_API_KEY, and optionally EMAIL_FROM on a domain verified in Resend.
 *         Without a verified domain, Resend's test sender only delivers to the Resend account's own address.
 */
const RESEND_TEST_FROM = 'Hirasa <onboarding@resend.dev>';

export function emailConfigured(): boolean {
  return !!(process.env.BREVO_API_KEY || process.env.RESEND_API_KEY);
}

export type Attachment = { filename: string; content: string /* base64 */ };
export type SendResult = 'sent' | 'notSetUp' | 'failed';
type Message = { to: string; subject: string; text: string; attachments?: Attachment[] };

/** "Hirasa <a@b.org>" or "a@b.org" → { name, email }. */
export function parseFrom(from: string): { name?: string; email: string } | null {
  const m = from.trim().match(/^(?:"?([^"<]*?)"?\s*<([^<>\s]+@[^<>\s]+)>|([^<>\s]+@[^<>\s]+))$/);
  if (!m) return null;
  const email = (m[2] ?? m[3]).trim();
  const name = m[1]?.trim();
  return name ? { name, email } : { email };
}

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function viaBrevo(key: string, msg: Message): Promise<SendResult> {
  // Brevo only sends from an address verified in the Brevo account.
  const sender = parseFrom(process.env.EMAIL_FROM ?? '');
  if (!sender) return 'notSetUp';
  const ok = await post('https://api.brevo.com/v3/smtp/email', { 'api-key': key }, {
    sender: { name: sender.name ?? 'Hirasa', email: sender.email },
    to: [{ email: msg.to }],
    subject: msg.subject,
    textContent: msg.text || msg.subject,
    attachment: msg.attachments?.map((a) => ({ name: a.filename, content: a.content })),
  });
  return ok ? 'sent' : 'failed';
}

async function viaResend(key: string, msg: Message): Promise<SendResult> {
  const ok = await post('https://api.resend.com/emails', { authorization: `Bearer ${key}` }, {
    from: process.env.EMAIL_FROM || RESEND_TEST_FROM,
    to: [msg.to],
    subject: msg.subject,
    text: msg.text,
    attachments: msg.attachments,
  });
  return ok ? 'sent' : 'failed';
}

export async function sendEmail(msg: Message): Promise<SendResult> {
  const brevo = process.env.BREVO_API_KEY;
  if (brevo) return viaBrevo(brevo, msg);
  const resend = process.env.RESEND_API_KEY;
  if (resend) return viaResend(resend, msg);
  return 'notSetUp';
}
