import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ANSWERS, ASSESSMENT, assessmentScore, spacing } from '@hirasa/shared';
import { ScoreBar } from '@/components/readiness-card';
import { AppText, Card, Chip, Chips, Note, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

/** The security self-assessment. Each answer saves as soon as it's tapped. */
export default function Assessment() {
  const { t } = useTranslation();
  const { assessment, setAnswer } = useApp();
  const { answered, total } = assessmentScore(assessment);
  return (
    <Screen>
      <AppText variant="muted">{t('assessment.intro')}</AppText>
      <AppText variant="label" testID="assessment-progress">{t('assessment.progress', { answered, total })}</AppText>
      <ScoreBar value={answered} max={total} />
      {ASSESSMENT.map((s) => (
        <View key={s.id} style={{ gap: spacing.sm }}>
          <AppText variant="heading" style={{ paddingTop: spacing.md }}>{t(`assessment.sections.${s.id}`)}</AppText>
          {s.questions.map((q) => {
            const current = assessment.answers[q];
            return (
              <Card key={q}>
                <AppText>{t(`assessment.q.${q}`)}</AppText>
                <Chips>
                  {ANSWERS.map((a) => (
                    <Chip key={a} testID={`q-${q}-${a}`} label={t(`assessment.answers.${a}`)} selected={current === a} onPress={() => setAnswer(q, current === a ? null : a)} />
                  ))}
                </Chips>
              </Card>
            );
          })}
        </View>
      ))}
      <Note icon="information-circle-outline">{t('assessment.about')}</Note>
    </Screen>
  );
}
