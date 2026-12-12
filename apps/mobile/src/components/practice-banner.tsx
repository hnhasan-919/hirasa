import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing } from '@hirasa/shared';
import { useApp } from '@/lib/app-state';
import { AppText } from './ui';

/** Quiet practice-mode notice: a small monospace label over a hairline, as in the template's page headers. */
export function PracticeBanner() {
  const { practice } = useApp();
  const { t } = useTranslation();
  if (!practice) return null;
  return (
    <View
      testID="practice-banner"
      accessibilityRole="text"
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderBottomWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.help }} />
      <AppText variant="label" style={{ flex: 1 }}>
        {t('common.practiceBanner')}
      </AppText>
    </View>
  );
}
