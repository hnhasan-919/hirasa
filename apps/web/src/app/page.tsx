import { colors, englishStrings as t } from '@hirasa/shared';

const rule: React.CSSProperties = { borderTop: `1px solid ${colors.border}`, borderBottom: `1px solid ${colors.border}`, padding: '20px 0' };

/** Admin web dashboard — Phase 1 placeholder. Laptop tasks (self-assessment, grants, translation review) land here later. */
export default function Home() {
  return (
    <main style={{ maxWidth: 760, margin: '0 auto', padding: '40px 24px 80px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span className="label">Hirasa</span>
        <span className="label">حراسة</span>
      </header>

      <section style={{ textAlign: 'center', padding: '96px 0 72px' }}>
        <p className="label" style={{ margin: 0 }}>Admin dashboard</p>
        <h1 style={{ fontWeight: 400, fontSize: 'clamp(40px, 7vw, 64px)', lineHeight: 1.15, margin: '16px 0' }}>{t.common.appName}</h1>
        <p style={{ color: colors.textSecondary, margin: 0 }}>{t.common.tagline}</p>
        <div style={{ width: 40, height: 1, background: colors.text, margin: '28px auto 0' }} />
      </section>

      <section style={{ ...rule, display: 'flex', gap: 24 }}>
        <span className="label">01</span>
        <div>
          <p style={{ margin: 0 }}>{t.screens.more}</p>
          <p style={{ margin: '6px 0 0', color: colors.textSecondary, fontSize: 15 }}>{t.common.comingSoon}</p>
        </div>
      </section>

      <p style={{ color: colors.textSecondary, fontSize: 15, textAlign: 'center', marginTop: 40 }}>{t.common.notAReplacement}</p>
    </main>
  );
}
