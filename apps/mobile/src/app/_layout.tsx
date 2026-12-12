import '@/lib/i18n';
import { LocaleProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '@hirasa/shared';
import { AppStateProvider, useApp } from '@/lib/app-state';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { ready, role, rtl } = useApp();
  const { t } = useTranslation();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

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
            headerTitleStyle: { color: colors.text },
            contentStyle: { backgroundColor: colors.background },
            headerBackTitle: t('common.back'),
          }}>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Protected guard={role === 'admin'}>
            <Stack.Screen name="(admin)" options={{ headerShown: false }} />
          </Stack.Protected>
          <Stack.Protected guard={role === 'volunteer'}>
            <Stack.Screen name="(volunteer)" options={{ headerShown: false }} />
          </Stack.Protected>
          <Stack.Protected guard={role === 'congregant'}>
            <Stack.Screen name="(congregant)" options={{ headerShown: false }} />
          </Stack.Protected>
          <Stack.Screen name="help" options={{ headerShown: false, presentation: 'modal' }} />
          <Stack.Screen name="settings" options={{ title: t('common.settings'), presentation: 'modal' }} />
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
