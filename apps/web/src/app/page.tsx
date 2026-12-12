import { colors, englishStrings as t } from '@hirasa/shared';

const card: React.CSSProperties = {
  background: colors.surface,
  border: `1px solid ${colors.border}`,
  borderRadius: 16,
  padding: 24,
};

/** Admin web dashboard — Phase 1 placeholder. Laptop tasks (self-assessment, grants, translation review) land here later. */
export default function Home() {
  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: '48px 24px', display: 'grid', gap: 16 }}>
      <div style={{ ...card, background: colors.primaryLight }}>
        <h1 style={{ margin: 0, fontWeight: 600 }}>{t.common.appName}</h1>
        <p style={{ margin: '8px 0 0', color: colors.textSecondary }}>{t.common.tagline}</p>
      </div>
      <div style={card}>
        <p style={{ margin: 0 }}>{t.screens.more}</p>
        <p style={{ margin: '8px 0 0', color: colors.textSecondary }}>{t.common.comingSoon}</p>
      </div>
      <p style={{ color: colors.textSecondary, fontSize: 15 }}>{t.common.notAReplacement}</p>
    </main>
  );
}
