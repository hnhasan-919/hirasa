import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, minTap, spacing } from '@hirasa/shared';
import { AppText, Card, Row, Screen, type IconName } from '@/components/ui';
import { useApp } from '@/lib/app-state';

function LinkRow({ icon, label, href, testID }: { icon: IconName; label: string; href: Href; testID?: string }) {
  const { rtl } = useApp();
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={() => router.push(href)} style={{ minHeight: minTap + 8, justifyContent: 'center', borderBottomWidth: 1, borderColor: colors.border }}>
      <Row style={{ gap: spacing.md }}>
        <Ionicons name={icon} size={22} color={colors.text} />
        <AppText style={{ flex: 1 }}>{label}</AppText>
        <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.label} />
      </Row>
    </Pressable>
  );
}

export default function More() {
  const { t } = useTranslation();
  return (
    <Screen>
      <LinkRow testID="more-details" icon="business-outline" label={t('more.details')} href="/setup" />
      <LinkRow testID="more-contacts" icon="call-outline" label={t('more.contacts')} href="/manage-contacts" />
      <Card>
        <AppText variant="small">{t('more.soon')}</AppText>
      </Card>
    </Screen>
  );
}
