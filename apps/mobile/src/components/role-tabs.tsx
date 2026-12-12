import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing } from '@hirasa/shared';
import { HelpNowButton } from './help-now-button';
import { PracticeBanner } from './practice-banner';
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
      <Ionicons name="settings-outline" size={24} color={colors.primary} />
    </Pressable>
  );
}

/** Shared tab layout: each role sees only its own tabs, plus the practice banner and Help now button. */
export function RoleTabs({ tabs }: { tabs: TabDef[] }) {
  const { t } = useTranslation();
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
          headerTitleStyle: { color: colors.text, fontWeight: '600' },
          headerRight: () => <SettingsButton />,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textSecondary,
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, minHeight: 64, paddingTop: 6 },
          tabBarLabelStyle: { fontSize: 13 },
        }}>
        {tabs.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: t(tab.titleKey),
              tabBarIcon: ({ color, size }) => <Ionicons name={tab.icon} color={String(color)} size={size} />,
            }}
          />
        ))}
      </Tabs>
      <HelpNowButton />
    </View>
  );
}
