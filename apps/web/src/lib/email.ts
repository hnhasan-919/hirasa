/**
 * Sends email through Resend (https://resend.com). Needs RESEND_API_KEY.
 * EMAIL_FROM is the sender, e.g. "Hirasa <reports@yourdomain.org>" on a domain verified in Resend.
 * Without a verified domain, Resend's test sender only delivers to the Resend account's own address.
 */
const DEFAULT_FROM = 'Hirasa <onboarding@resend.dev>';

export function emailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY;
}

export type Attachment = { filename: string; content: string /* base64 */ };
export type SendResult = 'sent' | 'notSetUp' | 'failed';

export async function sendEmail(msg: { to: string; subject: string; text: string; attachments?: Attachment[] }): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return 'notSetUp';
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM || DEFAULT_FROM, to: [msg.to], subject: msg.subject, text: msg.text, attachments: msg.attachments }),
      signal: AbortSignal.timeout(20000),
    });
    return res.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}
