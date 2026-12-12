import { useTranslation } from 'react-i18next';
import { useApp, type SyncState } from '@/lib/app-state';
import { Note } from './ui';

/** Tells people, calmly, where their data is: shared with the team, or safe on this phone. */
export function SyncNote({ state }: { state?: SyncState }) {
  const { t } = useTranslation();
  const app = useApp();
  const s = state ?? app.syncState;
  if (app.usingSample) return <Note icon="phone-portrait-outline">{t('sync.sampleLocal')}</Note>;
  if (!app.team) return <Note icon="phone-portrait-outline">{t('sync.notSetUp')}</Note>;
  if (s === 'idle') return app.unsentCount ? <Note icon="time-outline" tone="warn">{t('sync.unsent', { count: app.unsentCount })}</Note> : null;
  if (s === 'syncing') return <Note icon="sync-outline">{t('sync.syncing')}</Note>;
  if (s === 'synced') {
    return app.unsentCount ? <Note icon="time-outline" tone="warn">{t('sync.unsent', { count: app.unsentCount })}</Note> : <Note icon="checkmark-circle-outline" tone="good">{t('sync.synced')}</Note>;
  }
  return <Note icon="phone-portrait-outline" tone="warn">{t(`sync.${s}`)}</Note>;
}
