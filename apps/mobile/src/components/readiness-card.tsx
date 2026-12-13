import { router } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing } from '@hirasa/shared';
import { READINESS_ACTION, useReadiness } from '@/lib/readiness';
import { AppText, Button, Card, Row } from './ui';

/** A bar that fills to the score. */
export function ScoreBar({ value, max = 100 }: { value: number; max?: number }) {
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(100, (100 * value) / max))}%`, height: '100%', backgroundColor: colors.primary }} />
    </View>
  );
}

/** Admin Home: the readiness score and the one thing to do next. */
export function ReadinessCard() {
  const { t } = useTranslation();
  const { score, todo } = useReadiness();
  const next = todo[0];
  return (
    <Card>
      <AppText variant="label">{t('readiness.title')}</AppText>
      <Row style={{ alignItems: 'flex-end', gap: spacing.sm }}>
        <AppText variant="title" testID="readiness-score" style={{ fontSize: 40, lineHeight: 50 }}>{String(score)}</AppText>
        <AppText variant="small" style={{ paddingBottom: spacing.sm }}>{t('readiness.outOf')}</AppText>
      </Row>
      <ScoreBar value={score} />
      {next ? (
        <>
          <AppText variant="small">{t(`readiness.items.${next.id}.todo`)}</AppText>
          <Button testID="readiness-next" icon="arrow-forward-outline" label={t(`readiness.items.${next.id}.action`)} onPress={() => router.push(READINESS_ACTION[next.id])} />
        </>
      ) : (
        <AppText variant="small">{t('readiness.allDone')}</AppText>
      )}
      <Button testID="readiness-details" kind="quiet" label={t('readiness.details')} onPress={() => router.push('/readiness')} />
    </Card>
  );
}
