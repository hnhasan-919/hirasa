import '@/lib/i18n';
import { NotoSansArabic_400Regular, NotoSansArabic_600SemiBold } from '@expo-google-fonts/noto-sans-arabic';
import { Questrial_400Regular } from '@expo-google-fonts/questrial';
import { SpaceMono_400Regular } from '@expo-google-fonts/space-mono';
import { useFonts } from 'expo-font';
import { LocaleProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, fonts } from '@hirasa/shared';
import { AppStateProvider, useApp } from '@/lib/app-state';
import { useReducedMotion } from '@/lib/motion';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { ready, role, rtl } = useApp();
  const reduced = useReducedMotion();
  const { t } = useTranslation();
  const [fontsLoaded, fontError] = useFonts({
    Questrial_400Regular,
    SpaceMono_400Regular,
    NotoSansArabic_400Regular,
    NotoSansArabic_600SemiBold,
  });
  // If fonts fail to load, carry on with system fonts — the app must always open.
  const fontsReady = fontsLoaded || !!fontError;

  useEffect(() => {
    if (ready && fontsReady) SplashScreen.hideAsync();
  }, [ready, fontsReady]);

  if (!ready || !fontsReady) return null;

  const headerFont = rtl ? fonts.arabic : fonts.body;
  // New pages slide in from the reading side; pop-up screens rise from the bottom. Reduce Motion: a plain fade.
  const slide = reduced ? 'fade' : rtl ? 'slide_from_left' : 'slide_from_right';
  const rise = reduced ? 'fade' : 'slide_from_bottom';

  return (
    // `direction` flips rows, padding and the tab order for Arabic, Urdu, Persian and Pashto.
    <View style={{ flex: 1, direction: rtl ? 'rtl' : 'ltr', backgroundColor: colors.background }}>
      <LocaleProvider direction={rtl ? 'rtl' : 'ltr'}>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.background },
            headerShadowVisible: false,
            headerTintColor: colors.primary,
            headerTitleStyle: { color: colors.text, fontFamily: headerFont },
            contentStyle: { backgroundColor: colors.background },
            headerBackTitle: t('common.back'),
            animation: slide,
          }}>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="welcome" options={{ headerShown: false }} />
          <Stack.Protected guard={role === 'admin'}>
            <Stack.Screen name="(admin)" options={{ headerShown: false }} />
            <Stack.Screen name="setup" options={{ title: t('setup.title') }} />
            <Stack.Screen name="manage-contacts" options={{ title: t('contacts.title') }} />
            <Stack.Screen name="contact" options={{ title: t('contacts.editTitle'), presentation: 'modal', animation: rise }} />
            <Stack.Screen name="schedule-settings" options={{ title: t('schedule.settings') }} />
            <Stack.Screen name="member" options={{ title: t('people.team') }} />
            <Stack.Screen name="readiness" options={{ title: t('readiness.title') }} />
            <Stack.Screen name="assessment" options={{ title: t('assessment.title') }} />
            <Stack.Screen name="grant" options={{ title: t('grant.title') }} />
            <Stack.Screen name="teach" options={{ title: t('teach.title') }} />
            <Stack.Screen name="incident" options={{ title: t('incident.title') }} />
          </Stack.Protected>
          <Stack.Protected guard={role === 'volunteer'}>
            <Stack.Screen name="(volunteer)" options={{ headerShown: false }} />
            <Stack.Screen name="week" options={{ title: t('schedule.next7') }} />
          </Stack.Protected>
          <Stack.Protected guard={role === 'congregant'}>
            <Stack.Screen name="(congregant)" options={{ headerShown: false }} />
          </Stack.Protected>
          <Stack.Screen name="service" options={{ title: t('tabs.schedule') }} />
          <Stack.Screen name="lesson" options={{ title: t('tabs.learn') }} />
          <Stack.Screen name="help" options={{ headerShown: false, presentation: 'modal', animation: rise }} />
          <Stack.Screen name="settings" options={{ title: t('common.settings'), presentation: 'modal', animation: rise }} />
        </Stack>
      </LocaleProvider>
    </View>
  );
}

export default function RootLayout() {
  return (
    <AppStateProvider>
      <RootNavigator />
    </AppStateProvider>
  );
}
