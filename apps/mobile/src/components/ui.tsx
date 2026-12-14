import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, minTap, radius, spacing, type as fontSize } from '@hirasa/shared';
import { useApp } from '@/lib/app-state';
import { useEnter, usePressScale } from '@/lib/motion';
import { useFonts } from '@/lib/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type IconName = ComponentProps<typeof Ionicons>['name'];

type Variant = 'body' | 'small' | 'title' | 'heading' | 'muted' | 'label';

/**
 * Text that follows the chosen language: font, alignment and reading direction.
 * `label` is the template's small uppercase monospace (e.g. "01", "PRACTICE MODE").
 */
export function AppText({ style, variant = 'body', align, children, ...rest }: TextProps & { variant?: Variant; align?: 'start' | 'center' }) {
  const { rtl } = useApp();
  const f = useFonts();
  const isLabel = variant === 'label';
  const textAlign: TextStyle['textAlign'] = align === 'center' ? 'center' : rtl ? 'right' : 'left';
  const content = isLabel && f.upper && typeof children === 'string' ? children.toUpperCase() : children;
  return (
    <Text
      maxFontSizeMultiplier={2}
      style={[
        styles[variant],
        { fontFamily: isLabel ? f.label : f.body, textAlign, writingDirection: rtl ? 'rtl' : 'ltr' },
        isLabel && { letterSpacing: f.labelTracking },
        style,
      ]}
      {...rest}>
      {content}
    </Text>
  );
}

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const enter = useEnter();
  const body = <Animated.View style={[styles.screenInner, enter]}>{children}</Animated.View>;
  return (
    <SafeAreaView edges={['bottom']} style={styles.screen}>
      {scroll ? <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>{body}</ScrollView> : body}
    </SafeAreaView>
  );
}

/**
 * A quiet panel. The template avoids filled boxes, so the default is just hairline rules above and below.
 * Tones add a soft material wash (stone, linen, oak) when something needs to stand apart.
 */
export function Card({ children, style, tone = 'plain' }: { children: ReactNode; style?: ViewStyle; tone?: 'plain' | 'surface' | 'sage' | 'clay' | 'blue' | 'sand' }) {
  if (tone === 'plain') return <View style={[styles.rule, style]}>{children}</View>;
  const bg = { surface: colors.surface, sage: colors.primaryLight, clay: colors.helpLight, blue: colors.accentLight, sand: colors.accentLight }[tone];
  return <View style={[styles.card, { backgroundColor: bg }, style]}>{children}</View>;
}

/** Numbered section heading, as in the template: a small "01" label above a light title. */
export function Section({ number, title, children }: { number?: string; title: string; children?: ReactNode }) {
  return (
    <View style={{ gap: spacing.xs, marginTop: spacing.sm }}>
      {number ? <AppText variant="label">{number}</AppText> : null}
      <AppText variant="heading">{title}</AppText>
      {children}
    </View>
  );
}

/** Thin centered rule, like the one under the template's title. */
export function Rule({ center = false }: { center?: boolean }) {
  return <View style={{ height: 1, width: center ? 40 : '100%', backgroundColor: center ? colors.text : colors.border, alignSelf: center ? 'center' : 'stretch' }} />;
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
  const f = useFonts();
  const { pressed, scale, onPressIn, onPressOut } = usePressScale();
  const palette = {
    primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
    help: { bg: colors.help, fg: colors.onHelp, border: colors.help },
    quiet: { bg: 'transparent', fg: colors.text, border: colors.text },
  }[kind];
  // A quick flash while held: filled buttons lighten, outlined ones fill with a soft wash.
  const flash = pressed ? (kind === 'quiet' ? { backgroundColor: colors.primaryLight } : { opacity: 0.82 }) : null;
  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={[styles.button, { backgroundColor: palette.bg, borderColor: palette.border }, flash, { transform: [{ scale }] }]}>
      {icon ? <Ionicons name={icon} size={20} color={palette.fg} /> : null}
      <Text maxFontSizeMultiplier={2} style={[styles.buttonText, { color: palette.fg, fontFamily: f.strong }]}>
        {label}
      </Text>
    </AnimatedPressable>
  );
}

/**
 * A tappable row or tile (menu items, services, lessons, people). While held it flashes a soft wash
 * and dips very slightly, so every tap feels answered.
 */
export function Tappable({
  style,
  children,
  haptic = 'select',
  ...rest
}: Omit<ComponentProps<typeof Pressable>, 'style' | 'children'> & { style?: ViewStyle; children: ReactNode; haptic?: 'light' | 'select' | false }) {
  const { pressed, scale, onPressIn, onPressOut } = usePressScale(haptic);
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={[style, pressed && { backgroundColor: colors.primaryLight }, { transform: [{ scale: scale.interpolate({ inputRange: [0.97, 1], outputRange: [0.99, 1] }) }] }]}>
      {children}
    </AnimatedPressable>
  );
}

/** A large, tappable choice row with an icon (used on the "What's happening?" screen). */
export function ChoiceCard({ label, icon, onPress, testID, selected }: { label: string; icon: IconName; onPress: () => void; testID?: string; selected?: boolean }) {
  const { pressed, scale, onPressIn, onPressOut } = usePressScale('select');
  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={[styles.choice, (selected || pressed) && { backgroundColor: colors.primaryLight, borderColor: colors.text }, { transform: [{ scale }] }]}>
      <Ionicons name={icon} size={24} color={colors.text} />
      <AppText style={{ flex: 1, fontSize: fontSize.button }}>{label}</AppText>
      {selected ? <Ionicons name="checkmark" size={20} color={colors.text} /> : null}
    </AnimatedPressable>
  );
}

/** Labelled text box. Follows the reading direction; never letter-spaced. */
export function Field({ label, help, error, multiline, style, ...rest }: TextInputProps & { label: string; help?: string; error?: string | null }) {
  const { rtl } = useApp();
  const f = useFonts();
  return (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="label">{label}</AppText>
      {help ? <AppText variant="small">{help}</AppText> : null}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textSecondary}
        multiline={multiline}
        maxFontSizeMultiplier={2}
        style={[
          styles.input,
          { fontFamily: f.body, textAlign: rtl ? 'right' : 'left', writingDirection: rtl ? 'rtl' : 'ltr' },
          multiline && { minHeight: 120, textAlignVertical: 'top', paddingTop: spacing.sm },
          !!error && { borderColor: colors.help },
          style,
        ]}
        {...rest}
      />
      {error ? <AppText variant="small" style={{ color: colors.help }}>{error}</AppText> : null}
    </View>
  );
}

/** Small selectable option, for short lists like entrances. Selected = filled dark, plus a check (not color alone). */
export function Chip({ label, selected, onPress, testID }: { label: string; selected?: boolean; onPress: () => void; testID?: string }) {
  const f = useFonts();
  const { pressed, scale, onPressIn, onPressOut } = usePressScale('select');
  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={[styles.chip, pressed && !selected && { backgroundColor: colors.primaryLight }, selected && { backgroundColor: colors.primary, borderColor: colors.primary }, { transform: [{ scale }] }]}>
      {selected ? <Ionicons name="checkmark" size={16} color={colors.onPrimary} /> : null}
      <Text maxFontSizeMultiplier={2} style={{ fontFamily: f.body, fontSize: fontSize.small, color: selected ? colors.onPrimary : colors.text }}>
        {label}
      </Text>
    </AnimatedPressable>
  );
}

export function Chips({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>{children}</View>;
}

/** A quiet one-line status with an icon. */
export function Note({ icon, children, tone = 'muted' }: { icon: IconName; children: ReactNode; tone?: 'muted' | 'good' | 'warn' }) {
  const color = tone === 'good' ? colors.successText : tone === 'warn' ? colors.cautionText : colors.textSecondary;
  return (
    <Row style={{ alignItems: 'flex-start' }}>
      <Ionicons name={icon} size={18} color={color} style={{ marginTop: 2 }} />
      <AppText variant="small" style={{ flex: 1, color }}>{children}</AppText>
    </Row>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: minTap,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    fontSize: fontSize.body,
    color: colors.text,
  },
  chip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  screen: { flex: 1, backgroundColor: colors.background },
  screenInner: { padding: spacing.lg, gap: spacing.md },
  body: { fontSize: fontSize.body, color: colors.text, lineHeight: 26 },
  small: { fontSize: fontSize.small, color: colors.textSecondary, lineHeight: 22 },
  muted: { fontSize: fontSize.body, color: colors.textSecondary, lineHeight: 26 },
  title: { fontSize: fontSize.title, color: colors.text, lineHeight: 38 },
  heading: { fontSize: fontSize.heading, color: colors.text, lineHeight: 28 },
  label: { fontSize: fontSize.label, color: colors.label, lineHeight: 18 },
  rule: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border, paddingVertical: spacing.md, gap: spacing.sm },
  card: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: spacing.sm },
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
  buttonText: { fontSize: fontSize.button },
  choice: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
});
