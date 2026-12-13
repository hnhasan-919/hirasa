import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { colors, resources } from '@hirasa/shared';
import { storeLinks } from '@/lib/download';

export const metadata: Metadata = { title: 'Get Hirasa', description: "Download Hirasa to join your masjid's safety team." };

const button: React.CSSProperties = {
  display: 'block', padding: '14px 20px', border: `1px solid ${colors.text}`, color: colors.text,
  textDecoration: 'none', textAlign: 'center', borderRadius: 6, marginTop: 12,
};

/** The page the volunteer invite links to: store buttons, then how to join with the team code. English and Arabic. */
async function Content() {
  await connection(); // read the store links at request time, so setting them in Vercel takes effect
  const links = storeLinks();
  const none = !links.ios && !links.android;
  return (
    <main style={{ maxWidth: 520, margin: '0 auto', padding: '40px 24px 80px' }}>
      {(['en', 'ar'] as const).map((lang) => {
        const d = resources[lang].translation.download;
        return (
          <section key={lang} lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} style={{ padding: '24px 0', borderBottom: `1px solid ${colors.border}` }}>
            <p className="label" style={{ margin: 0 }}>{resources[lang].translation.common.appName}</p>
            <h1 style={{ fontWeight: 400, fontSize: 32, margin: '12px 0' }}>{d.title}</h1>
            <p style={{ color: colors.textSecondary, margin: 0 }}>{d.intro}</p>
            {links.ios ? <a style={button} href={links.ios}>{d.appStore}</a> : null}
            {links.android ? <a style={button} href={links.android}>{d.playStore}</a> : null}
            {none ? <p style={{ marginTop: 16 }}>{d.comingSoon}</p> : null}
            <ol style={{ paddingInlineStart: 20, marginTop: 20, lineHeight: 1.6 }}>
              {d.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </section>
        );
      })}
    </main>
  );
}

export default function Download() {
  return (
    <Suspense fallback={null}>
      <Content />
    </Suspense>
  );
}
