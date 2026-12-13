import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, LESSONS, spacing, type LessonId } from '@hirasa/shared';
import { AppText, Button, Card, ChoiceCard, Note, Row, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

type Section = { title: string; body: string };
type Question = { q: string; options: string[]; why: string };

/**
 * Teach mode (admin): lead a lesson in person. Each part fills the screen so a small group can read
 * along, quiz answers stay hidden until the admin reveals them, and at the end the admin marks who
 * attended so the lesson counts for them.
 */
export default function Teach() {
  const { t } = useTranslation();
  const [lesson, setLesson] = useState<LessonId | null>(null);
  const [step, setStep] = useState(0);
  const [shown, setShown] = useState(false);

  if (!lesson) {
    return (
      <Screen>
        <AppText variant="muted">{t('teach.intro')}</AppText>
        <AppText variant="heading">{t('teach.pick')}</AppText>
        {LESSONS.map((l) => (
          <ChoiceCard
            key={l.id}
            testID={`teach-${l.id}`}
            icon="easel-outline"
            label={`${t(`lessons.${l.id}.title`)} · ${t('learn.minutes', { count: l.minutes })}`}
            onPress={() => {
              setLesson(l.id);
              setStep(0);
              setShown(false);
            }}
          />
        ))}
      </Screen>
    );
  }

  const def = LESSONS.find((l) => l.id === lesson)!;
  const sections = t(`lessons.${lesson}.sections`, { returnObjects: true }) as Section[];
  const quiz = t(`lessons.${lesson}.quiz`, { returnObjects: true }) as Question[];
  const total = sections.length + quiz.length;
  const header = <Stack.Screen options={{ title: t(`lessons.${lesson}.title`) }} />;
  const go = (n: number) => {
    setStep(n);
    setShown(false);
  };
  const nav = (
    <Row style={{ gap: spacing.sm }}>
      <View style={{ flex: 1 }}>
        <Button kind="quiet" icon="arrow-back-outline" label={t('teach.back')} onPress={() => (step === 0 ? setLesson(null) : go(step - 1))} />
      </View>
      <View style={{ flex: 1 }}>
        <Button testID="teach-next" icon="arrow-forward-outline" label={t('teach.next')} onPress={() => go(step + 1)} />
      </View>
    </Row>
  );

  if (step >= total) {
    return (
      <Screen>
        {header}
        <Attendance lesson={lesson} onAnother={() => setLesson(null)} />
      </Screen>
    );
  }

  if (step < sections.length) {
    const sec = sections[step];
    const practice = 'practiceRun' in def && def.practiceRun && step === sections.length - 1;
    return (
      <Screen>
        {header}
        <AppText variant="label">{`${step + 1} / ${total}`}</AppText>
        {/* Bigger text, for reading along over the admin's shoulder. */}
        <AppText variant="title" testID="teach-title">{sec.title}</AppText>
        <AppText style={{ fontSize: 22, lineHeight: 34 }}>{sec.body}</AppText>
        {practice ? <Note icon="shield-checkmark-outline" tone="good">{t('teach.practiceNote')}</Note> : null}
        {nav}
      </Screen>
    );
  }

  const qi = step - sections.length;
  const q = quiz[qi];
  const answer = def.answers[qi];
  return (
    <Screen>
      {header}
      <AppText variant="label">{t('teach.question', { n: qi + 1, total: quiz.length })}</AppText>
      <AppText variant="title" testID="teach-question">{q.q}</AppText>
      {q.options.map((o, i) => (
        <Card key={i} tone={shown && i === answer ? 'sage' : 'plain'}>
          <Row style={{ gap: spacing.sm }}>
            <AppText variant="label">{String.fromCharCode(65 + i)}</AppText>
            <AppText style={{ flex: 1, fontSize: 20, lineHeight: 30, color: shown && i === answer ? colors.successText : colors.text }}>{o}</AppText>
          </Row>
        </Card>
      ))}
      {shown ? (
        <Card tone="sage" >
          <AppText testID="teach-why">{q.why}</AppText>
        </Card>
      ) : (
        <Button testID="teach-reveal" kind="quiet" icon="eye-outline" label={t('teach.showAnswer')} onPress={() => setShown(true)} />
      )}
      {nav}
    </Screen>
  );
}

/** The admin marks who was there; the lesson then counts as done for them. */
function Attendance({ lesson, onAnother }: { lesson: LessonId; onAnother: () => void }) {
  const { t } = useTranslation();
  const { members, creditLesson } = useApp();
  const [picked, setPicked] = useState<string[]>([]);
  const [state, setState] = useState<'idle' | 'saving' | 'done' | 'failed'>('idle');
  const [credited, setCredited] = useState(0);

  if (state === 'done') {
    return (
      <>
        <Note icon="checkmark-circle-outline" tone="good">{t('teach.done', { count: credited })}</Note>
        <Button testID="teach-another" kind="quiet" icon="easel-outline" label={t('teach.another')} onPress={onAnother} />
        <Button testID="teach-finish" icon="checkmark" label={t('teach.finish')} onPress={() => router.back()} />
      </>
    );
  }

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <>
      <AppText variant="title">{t('teach.who')}</AppText>
      <AppText variant="small">{t('teach.whoHelp')}</AppText>
      {members.length === 0 ? <Note icon="people-outline">{t('teach.noVolunteers')}</Note> : null}
      {members.map((m) => {
        const done = m.lessons.includes(lesson);
        return (
          <ChoiceCard
            key={m.id}
            testID={`attend-${m.id}`}
            icon={done ? 'checkmark-done-outline' : picked.includes(m.id) ? 'checkbox-outline' : 'square-outline'}
            label={done ? `${m.name} · ${t('teach.alreadyDone')}` : m.name}
            selected={picked.includes(m.id)}
            onPress={() => (done ? undefined : toggle(m.id))}
          />
        );
      })}
      {state === 'failed' ? <Note icon="alert-circle-outline" tone="warn">{t('teach.failed')}</Note> : null}
      <Button
        testID="teach-credit"
        icon="school-outline"
        label={state === 'saving' ? t('teach.saving') : picked.length ? t('teach.credit', { count: picked.length }) : t('teach.creditNone')}
        onPress={async () => {
          if (!picked.length || state === 'saving') return;
          setState('saving');
          const failed = await creditLesson(lesson, picked);
          setCredited(picked.length - failed);
          setPicked([]);
          setState(failed ? 'failed' : 'done');
        }}
      />
      <Button kind="quiet" label={t('teach.finish')} onPress={() => router.back()} />
    </>
  );
}
