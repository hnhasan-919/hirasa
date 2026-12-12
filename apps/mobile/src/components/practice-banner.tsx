import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing } from '@hirasa/shared';
import { useApp } from '@/lib/app-state';
import { AppText } from './ui';

/** Soft banner shown on every screen while practice mode is on. */
export function PracticeBanner() {
  const { practice } = useApp();
  const { t } = useTranslation();
  if (!practice) return null;
  return (
    <View
      testID="practice-banner"
      accessibilityRole="text"
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.accentLight, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
      <Ionicons name="school-outline" size={18} color={colors.text} />
      <AppText variant="small" style={{ color: colors.text, flex: 1 }}>
        {t('common.practiceBanner')}
      </AppText>
    </View>
  );
}
