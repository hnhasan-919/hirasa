import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { colors } from '@hirasa/shared';

export default function HelpLayout() {
  const { t } = useTranslation();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text },
        contentStyle: { backgroundColor: colors.background },
        headerBackTitle: t('common.back'),
      }}>
      <Stack.Screen name="index" options={{ title: t('help.button') }} />
      <Stack.Screen name="call" options={{ title: t('call.title') }} />
      <Stack.Screen name="threat" options={{ title: t('threat.title') }} />
      <Stack.Screen name="next" options={{ title: t('next.title') }} />
    </Stack>
  );
}
