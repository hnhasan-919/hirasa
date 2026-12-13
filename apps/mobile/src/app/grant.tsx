import { router } from 'expo-router';
import { Share, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { assessmentScore, colors, grantDraft, localYMD, spacing } from '@hirasa/shared';
import { AppText, Button, Card, Note, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

/** A grant application draft built from the masjid's own details. Always in English. */
export default function Grant() {
  const { t } = useTranslation();
  const { mosque, members, incidents, assessment, services, usingSample } = useApp();
  if (usingSample) {
    return (
      <Screen>
        <Note icon="information-circle-outline">{t('grant.sample')}</Note>
        <Button icon="business-outline" label={t('setup.start')} onPress={() => router.push('/setup')} />
      </Screen>
    );
  }
  const draft = grantDraft({ mosque, members, incidents, assessment, servicesPerWeek: services.length, today: localYMD(new Date()) });
  return (
    <Screen>
      <AppText variant="muted">{t('grant.intro')}</AppText>
      <Note icon="language-outline">{t('grant.english')}</Note>
      <Note icon="create-outline">{t('grant.fillIn')}</Note>
      {assessmentScore(assessment).answered === 0 ? (
        <Card tone="sand">
          <AppText>{t('grant.assessFirst')}</AppText>
          <Button kind="quiet" icon="clipboard-outline" label={t('grant.openAssessment')} onPress={() => router.push('/assessment')} />
        </Card>
      ) : null}
      <Button testID="grant-share" icon="share-outline" label={t('grant.share')} onPress={() => Share.share({ message: draft })} />
      <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: spacing.md, backgroundColor: colors.surface }}>
        {/* Left to right on purpose: the draft is English even when the app is in Arabic. */}
        <AppText testID="grant-text" selectable variant="small" style={{ writingDirection: 'ltr', textAlign: 'left' }}>{draft}</AppText>
      </View>
      <AppText variant="small">{t('grant.check')}</AppText>
    </Screen>
  );
}
