import { z } from 'zod';
import { sendEmail } from '@/lib/email';
import { byAdminKey, json, preflight, readJson, withStore } from '@/lib/http';

export const OPTIONS = preflight;

/** About 3 MB of PDF once decoded; a one-page report is far smaller. */
const MAX_BASE64 = 4_000_000;

const Body = z.object({
  /** The PDF the admin's phone made, base64. Must really be a PDF ("%PDF" → "JVBER"). */
  pdf: z.string().max(MAX_BASE64).regex(/^JVBER[A-Za-z0-9+/=\s]*$/),
  subject: z.string().trim().min(1).max(200),
  text: z.string().max(2000).default(''),
});

/**
 * POST /api/incidents/:id/email — emails an incident report PDF to the admin.
 * The recipient is always the admin email saved at setup, never an address sent in the request,
 * so this can't be used to send mail to anyone else.
 * Answers { sent: true } or { sent: false, reason: 'noEmail' | 'emailNotSetUp' }.
 */
export async function POST(req: Request, ctx: RouteContext<'/api/incidents/[id]/email'>) {
  const { id } = await ctx.params;
  const body = Body.safeParse(await readJson(req));
  if (!body.success) return json({ error: 'Send the report as a PDF with a subject.' }, 400);
  return withStore(async (store) => {
    const found = await byAdminKey(store, req);
    if (!found) return json({ error: 'Only the admin phone can email reports.' }, 403);
    const to = await store.getAdminEmail(found.mosque.id);
    if (!to) return json({ sent: false, reason: 'noEmail' });
    const safeId = id.replace(/[^A-Za-z0-9-]/g, '').slice(0, 64) || 'incident';
    const r = await sendEmail({
      to,
      subject: body.data.subject,
      text: body.data.text,
      attachments: [{ filename: `hirasa-${safeId}.pdf`, content: body.data.pdf.replace(/\s/g, '') }],
    });
    if (r === 'notSetUp') return json({ sent: false, reason: 'emailNotSetUp' });
    if (r === 'failed') return json({ error: 'The email service had a problem. Try again.' }, 502);
    return json({ sent: true });
  });
}
