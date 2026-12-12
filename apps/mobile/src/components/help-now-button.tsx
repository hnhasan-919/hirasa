import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, type as fontSize } from '@hirasa/shared';
import { useApp } from '@/lib/app-state';

/** The calm, always-visible "Help now" button for admins and volunteers. */
export function HelpNowButton() {
  const { t } = useTranslation();
  const { role, rtl } = useApp();
  if (role === 'congregant') return null;
  return (
    <Pressable
      testID="help-now"
      accessibilityRole="button"
      accessibilityLabel={t('help.button')}
      onPress={() => router.push('/help')}
      style={({ pressed }) => [styles.fab, rtl ? { left: spacing.md } : { right: spacing.md }, pressed && { opacity: 0.9 }]}>
      <Ionicons name="hand-left-outline" size={22} color={colors.onHelp} />
      <Text maxFontSizeMultiplier={1.6} style={styles.label}>
        {t('help.button')}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    bottom: 96,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.help,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    shadowColor: '#2F3A35',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  label: { color: colors.onHelp, fontSize: fontSize.button, fontWeight: '600' },
});
