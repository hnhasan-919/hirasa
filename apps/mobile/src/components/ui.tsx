import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type TextProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, minTap, radius, spacing, type as fontSize } from '@hirasa/shared';
import { useApp } from '@/lib/app-state';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Text that aligns to the reading direction of the chosen language. */
export function AppText({ style, variant = 'body', ...rest }: TextProps & { variant?: 'body' | 'small' | 'title' | 'heading' | 'muted' }) {
  const { rtl } = useApp();
  return (
    <Text
      maxFontSizeMultiplier={2}
      style={[styles[variant], { textAlign: rtl ? 'right' : 'left', writingDirection: rtl ? 'rtl' : 'ltr' }, style]}
      {...rest}
    />
  );
}

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const body = <View style={styles.screenInner}>{children}</View>;
  return (
    <SafeAreaView edges={['bottom']} style={styles.screen}>
      {scroll ? <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>{body}</ScrollView> : body}
    </SafeAreaView>
  );
}

export function Card({ children, style, tone = 'surface' }: { children: ReactNode; style?: ViewStyle; tone?: 'surface' | 'sage' | 'clay' | 'blue' | 'sand' }) {
  const bg = { surface: colors.surface, sage: colors.primaryLight, clay: colors.helpLight, blue: colors.accentLight, sand: colors.sand }[tone];
  return <View style={[styles.card, { backgroundColor: bg }, style]}>{children}</View>;
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, style]}>{children}</View>;
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  icon,
  accessibilityHint,
  testID,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'help' | 'quiet';
  icon?: IconName;
  accessibilityHint?: string;
  testID?: string;
}) {
  const palette = {
    primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
    help: { bg: colors.help, fg: colors.onHelp, border: colors.help },
    quiet: { bg: colors.surface, fg: colors.primary, border: colors.border },
  }[kind];
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: palette.bg, borderColor: palette.border, opacity: pressed ? 0.85 : 1 }]}>
      {icon ? <Ionicons name={icon} size={22} color={palette.fg} /> : null}
      <Text maxFontSizeMultiplier={2} style={[styles.buttonText, { color: palette.fg }]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A big, tappable choice card with an icon (used on the "What's happening?" screen). */
export function ChoiceCard({ label, icon, onPress, testID, selected }: { label: string; icon: IconName; onPress: () => void; testID?: string; selected?: boolean }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.choice, selected && { borderColor: colors.primary, backgroundColor: colors.primaryLight }, pressed && { backgroundColor: colors.primaryLight }]}>
      <View style={styles.choiceIcon}>
        <Ionicons name={icon} size={26} color={colors.primary} />
      </View>
      <AppText style={{ flex: 1, fontSize: fontSize.button }}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  screenInner: { padding: spacing.md, gap: spacing.md },
  body: { fontSize: fontSize.body, color: colors.text, lineHeight: 24 },
  small: { fontSize: fontSize.small, color: colors.textSecondary, lineHeight: 21 },
  muted: { fontSize: fontSize.body, color: colors.textSecondary, lineHeight: 24 },
  title: { fontSize: fontSize.title, color: colors.text, fontWeight: '600', lineHeight: 34 },
  heading: { fontSize: fontSize.heading, color: colors.text, fontWeight: '600', lineHeight: 28 },
  card: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: spacing.sm },
  button: {
    minHeight: minTap + 6,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  buttonText: { fontSize: fontSize.button, fontWeight: '600' },
  choice: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  choiceIcon: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
});
