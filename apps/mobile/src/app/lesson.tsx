import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { callScriptLines, colors, LESSONS, spacing, type IncidentType } from '@hirasa/shared';
import { AppText, Button, Card, ChoiceCard, Note, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

type Section = { title: string; body: string };
type Question = { q: string; options: string[]; why: string };

const PRACTICE_TYPES: IncidentType[] = ['medical', 'fire', 'suspicious'];

/** A practice run of Help now that lives inside the lesson. It never opens the dialer. */
function PracticeRun({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const { mosque, schedule, post } = useApp();
  const [type, setType] = useState<IncidentType | null>(null);
  const lines = type
    ? callScriptLines({
        mosqueName: mosque.name,
        address: mosque.address,
        crossStreet: mosque.crossStreet,
        entrance: post ?? schedule.posts[0] ?? mosque.entrances[0],
        headcount: mosque.typicalHeadcount,
        what: t(`help.types.${type}`),
      })
    : [];
  return (
    <Card tone="clay">
      <AppText variant="heading">{t('learn.practiceTitle')}</AppText>
      <AppText variant="small">{t('learn.practiceHelp')}</AppText>
      {PRACTICE_TYPES.map((k) => (
        <ChoiceCard
          key={k}
          testID={`practice-${k}`}
          icon={k === 'medical' ? 'medkit-outline' : k === 'fire' ? 'flame-outline' : 'eye-outline'}
          label={t(`help.types.${k}`)}
          selected={type === k}
          onPress={() => {
            setType(k);
            onDone();
          }}
        />
      ))}
      {type ? (
        <View style={{ gap: spacing.xs }} testID="practice-result">
          <Note icon="shield-checkmark-outline" tone="good">{t('learn.practiceResult')}</Note>
          {lines.map((l) => (
            <AppText key={l.key}>{t(l.key, l.values)}</AppText>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

/** One lesson: a few short sections, then a 3-question quiz. */
export default function LessonScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { completeLesson } = useApp();
  const lesson = LESSONS.find((l) => l.id === id);
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [practiced, setPracticed] = useState(false);
  if (!lesson) return null;

  const sections = t(`lessons.${lesson.id}.sections`, { returnObjects: true }) as Section[];
  const quiz = t(`lessons.${lesson.id}.quiz`, { returnObjects: true }) as Question[];
  const total = sections.length + quiz.length;
  const title = t(`lessons.${lesson.id}.title`);
  const header = <Stack.Screen options={{ title }} />;

  if (step >= total) {
    return (
      <Screen>
        {header}
        <Note icon="checkmark-circle-outline" tone="good">{t('learn.finished')}</Note>
        <Button testID="lesson-back" icon="book-outline" label={t('learn.backToLessons')} onPress={() => router.back()} />
      </Screen>
    );
  }

  const progress = <AppText variant="label">{`${step + 1} / ${total}`}</AppText>;

  if (step < sections.length) {
    const sec = sections[step];
    const last = step === sections.length - 1;
    const needsPractice = 'practiceRun' in lesson && lesson.practiceRun && last;
    return (
      <Screen>
        {header}
        {progress}
        <AppText variant="title">{sec.title}</AppText>
        <AppText testID="lesson-body">{sec.body}</AppText>
        {needsPractice ? <PracticeRun onDone={() => setPracticed(true)} /> : null}
        {!needsPractice || practiced ? <Button testID="lesson-next" icon="arrow-forward-outline" label={last ? t('learn.quiz') : t('learn.next')} onPress={() => setStep(step + 1)} /> : null}
      </Screen>
    );
  }

  const qi = step - sections.length;
  const q = quiz[qi];
  const answer = lesson.answers[qi];
  const right = picked === answer;
  return (
    <Screen>
      {header}
      {progress}
      <AppText variant="label">{t('learn.question', { n: qi + 1, total: quiz.length })}</AppText>
      <AppText variant="heading">{q.q}</AppText>
      {q.options.map((o, i) => (
        <ChoiceCard key={i} testID={`answer-${i}`} icon={picked === i ? (right ? 'checkmark-circle-outline' : 'close-circle-outline') : 'ellipse-outline'} label={o} selected={picked === i} onPress={() => setPicked(i)} />
      ))}
      {picked !== null ? (
        <Card tone={right ? 'sage' : 'sand'}>
          <AppText variant="heading" style={{ color: right ? colors.successText : colors.text }}>{right ? t('learn.correct') : t('learn.wrong')}</AppText>
          <AppText>{q.why}</AppText>
        </Card>
      ) : null}
      {right ? (
        <Button
          testID="quiz-next"
          icon="arrow-forward-outline"
          label={t('learn.next')}
          onPress={() => {
            if (qi === quiz.length - 1) completeLesson(lesson.id);
            setPicked(null);
            setStep(step + 1);
          }}
        />
      ) : picked !== null ? (
        <Button testID="quiz-retry" kind="quiet" icon="refresh-outline" label={t('common.tryAgain')} onPress={() => setPicked(null)} />
      ) : null}
    </Screen>
  );
}
