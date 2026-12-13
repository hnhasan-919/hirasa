import { router } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@hirasa/shared';
import { ScoreBar } from '@/components/readiness-card';
import { AppText, Button, Card, Note, Row, Screen } from '@/components/ui';
import { READINESS_ACTION, useReadiness } from '@/lib/readiness';

/** Every part of the readiness score, with what to do about the ones not finished. */
export default function Readiness() {
  const { t } = useTranslation();
  const { score, items, usingSample } = useReadiness();
  return (
    <Screen>
      <Row style={{ alignItems: 'flex-end', gap: spacing.sm }}>
        <AppText variant="title" style={{ fontSize: 40, lineHeight: 50 }}>{String(score)}</AppText>
        <AppText variant="small" style={{ paddingBottom: spacing.sm }}>{t('readiness.outOf')}</AppText>
      </Row>
      <ScoreBar value={score} />
      <AppText variant="muted">{t('readiness.help')}</AppText>
      {usingSample ? <Note icon="information-circle-outline">{t('readiness.sampleNote')}</Note> : null}
      {items.map((i) => (
        <Card key={i.id}>
          <Row style={{ justifyContent: 'space-between', gap: spacing.md }}>
            <AppText variant="heading" style={{ flex: 1 }}>{t(`readiness.items.${i.id}.title`)}</AppText>
            <AppText variant="label" testID={`readiness-${i.id}`}>{t('readiness.points', { points: i.points, max: i.max })}</AppText>
          </Row>
          <ScoreBar value={i.points} max={i.max} />
          {i.points < i.max ? (
            <View style={{ gap: spacing.xs }}>
              <AppText variant="small">{t(`readiness.items.${i.id}.todo`)}</AppText>
              <Button kind="quiet" icon="arrow-forward-outline" label={t(`readiness.items.${i.id}.action`)} onPress={() => router.push(READINESS_ACTION[i.id])} />
            </View>
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}
