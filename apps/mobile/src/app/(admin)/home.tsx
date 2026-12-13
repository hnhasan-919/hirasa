import { router } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@hirasa/shared';
import { ReadinessCard } from '@/components/readiness-card';
import { SyncNote } from '@/components/sync-note';
import { AppText, Button, Card, Row, Rule, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

export default function AdminHome() {
  const { t } = useTranslation();
  const { mosque, usingSample, incidents, contacts } = useApp();
  const open = incidents.filter((i) => i.status === 'open' && !i.practice).length;
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl }}>
        <AppText variant="label" align="center">{mosque.name}</AppText>
        <AppText variant="title" align="center">{t('common.welcome')}</AppText>
        <View style={{ height: spacing.sm }} />
        <Rule center />
        {usingSample ? (
          <>
            <View style={{ height: spacing.xs }} />
            <AppText variant="label" align="center">{t('common.sampleData')}</AppText>
          </>
        ) : null}
      </View>

      <ReadinessCard />

      {usingSample ? (
        <Card>
          <Row style={{ alignItems: 'flex-start', gap: spacing.md }}>
            <AppText variant="label">01</AppText>
            <View style={{ flex: 1, gap: spacing.xs }}>
              <AppText>{t('setup.usingSample')}</AppText>
              <AppText variant="small">{t('setup.usingSampleHelp')}</AppText>
            </View>
          </Row>
          <Button testID="start-setup" icon="business-outline" label={t('setup.start')} onPress={() => router.push('/setup')} />
        </Card>
      ) : (
        <>
          <Card>
            <Row style={{ alignItems: 'flex-start', gap: spacing.md }}>
              <AppText variant="label">01</AppText>
              <View style={{ flex: 1, gap: spacing.xs }}>
                <AppText>{t('incidents.title')}</AppText>
                <AppText variant="small">{t('incidents.open')}: {open}</AppText>
              </View>
            </Row>
            <Button kind="quiet" label={t('incidents.title')} onPress={() => router.navigate('/incidents')} />
          </Card>
          <Card>
            <Row style={{ alignItems: 'flex-start', gap: spacing.md }}>
              <AppText variant="label">02</AppText>
              <View style={{ flex: 1, gap: spacing.xs }}>
                <AppText>{t('contacts.title')}: {contacts.length}</AppText>
                {contacts.length === 0 ? <AppText variant="small">{t('contacts.emptyAdmin')}</AppText> : null}
              </View>
            </Row>
            <Button kind="quiet" label={t('contacts.manage')} onPress={() => router.push('/manage-contacts')} />
          </Card>
          <SyncNote />
        </>
      )}

      <AppText variant="small" align="center">{t('common.notAReplacement')}</AppText>
    </Screen>
  );
}
