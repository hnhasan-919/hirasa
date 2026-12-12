import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@hirasa/shared';
import { AppText, Card, Row, Rule, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

export default function AdminHome() {
  const { t } = useTranslation();
  const { mosque, incidents } = useApp();
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl }}>
        <AppText variant="label" align="center">{mosque.name}</AppText>
        <AppText variant="title" align="center">{t('common.welcome')}</AppText>
        <View style={{ height: spacing.sm }} />
        <Rule center />
        <View style={{ height: spacing.xs }} />
        <AppText variant="label" align="center">{t('common.sampleData')}</AppText>
      </View>

      <Card>
        <Row style={{ alignItems: 'flex-start', gap: spacing.md }}>
          <AppText variant="label">01</AppText>
          <View style={{ flex: 1, gap: spacing.xs }}>
            <AppText>{t('screens.home')}</AppText>
            <AppText variant="small">{t('common.comingSoon')}</AppText>
          </View>
        </Row>
      </Card>

      {incidents.length > 0 ? (
        <Card>
          <Row style={{ alignItems: 'flex-start', gap: spacing.md }}>
            <AppText variant="label">02</AppText>
            <AppText style={{ flex: 1 }}>
              {t('tabs.incidents')}: {incidents.length}
            </AppText>
          </Row>
        </Card>
      ) : null}

      <AppText variant="small" align="center">{t('common.notAReplacement')}</AppText>
    </Screen>
  );
}
