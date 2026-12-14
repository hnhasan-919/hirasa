import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing } from '@hirasa/shared';
import { HelpNowButton } from './help-now-button';
import { PracticeBanner } from './practice-banner';
import { useReducedMotion } from '@/lib/motion';
import { useFonts } from '@/lib/typography';
import type { IconName } from './ui';

export type TabDef = { name: string; titleKey: string; icon: IconName };

function SettingsButton() {
  const { t } = useTranslation();
  return (
    <Pressable
      testID="open-settings"
      accessibilityRole="button"
      accessibilityLabel={t('common.settings')}
      onPress={() => router.push('/settings')}
      hitSlop={12}
      style={{ paddingHorizontal: spacing.md, minHeight: 48, justifyContent: 'center' }}>
      <Ionicons name="settings-outline" size={22} color={colors.text} />
    </Pressable>
  );
}

/** Shared tab layout: each role sees only its own tabs, plus the practice banner and Help now button. */
export function RoleTabs({ tabs }: { tabs: TabDef[] }) {
  const { t } = useTranslation();
  const f = useFonts();
  const reduced = useReducedMotion();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Tabs
        screenLayout={({ children }) => (
          <View style={{ flex: 1 }}>
            <PracticeBanner />
            {children}
          </View>
        )}
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
          headerTitleStyle: { color: colors.text, fontFamily: f.body, fontSize: 20 },
          headerRight: () => <SettingsButton />,
          // Switching tabs slides the page across a little; Reduce Motion: a simple fade.
          animation: reduced ? 'fade' : 'shift',
          tabBarActiveTintColor: colors.text,
          tabBarInactiveTintColor: colors.label,
          tabBarStyle: { backgroundColor: colors.background, borderTopColor: colors.border, minHeight: 64, paddingTop: 6 },
          tabBarLabelStyle: { fontSize: 13, fontFamily: f.body },
        }}>
        {tabs.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: t(tab.titleKey),
              tabBarIcon: ({ color, size, focused }) => (
                <Ionicons name={focused ? (tab.icon.replace('-outline', '') as IconName) : tab.icon} color={String(color)} size={size} />
              ),
            }}
          />
        ))}
      </Tabs>
      <HelpNowButton />
    </View>
  );
}
