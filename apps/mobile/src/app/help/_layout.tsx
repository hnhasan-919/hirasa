import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { colors } from '@hirasa/shared';
import { useFonts } from '@/lib/typography';

export default function HelpLayout() {
  const { t } = useTranslation();
  const f = useFonts();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text, fontFamily: f.body },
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
