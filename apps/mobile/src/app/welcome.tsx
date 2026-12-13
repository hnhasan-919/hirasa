import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing, type Role } from '@hirasa/shared';
import { JoinForm } from '@/components/join-team';
import { LanguagePicker } from '@/components/language-picker';
import { AppText, Button, ChoiceCard, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

type Step = 'language' | 'who' | 'join';
const HOME: Record<Role, string> = { admin: '/setup', volunteer: '/today', congregant: '/' };

/** First launch: choose a language, say who you are, and (volunteers) join your masjid with the team code. */
export default function Welcome() {
  const { t } = useTranslation();
  const app = useApp();
  const [step, setStep] = useState<Step>('language');
  const [done, setDone] = useState<Role | null>(null);

  // Go on once the chosen role is in place, so the right screens are open to this person.
  useEffect(() => {
    if (done && app.welcomed && app.role === done) router.replace(HOME[done] as never);
  }, [done, app.welcomed, app.role]);

  const finish = (role: Role) => {
    app.finishWelcome(role);
    setDone(role);
  };

  return (
    <Screen>
      <View style={{ gap: spacing.xs, paddingTop: spacing.lg }}>
        <AppText variant="label">{t('common.appName')}</AppText>
        <AppText variant="title">{t(`welcome.${step}Title`)}</AppText>
      </View>

      {step === 'language' ? (
        <>
          <AppText variant="muted">{t('welcome.languageHelp')}</AppText>
          <LanguagePicker />
          <Button testID="welcome-next" icon="arrow-forward" label={t('onboarding.next')} onPress={() => setStep('who')} />
        </>
      ) : null}

      {step === 'who' ? (
        <>
          <ChoiceCard testID="welcome-volunteer" icon="shield-checkmark-outline" label={t('welcome.volunteer')} onPress={() => setStep('join')} />
          <ChoiceCard testID="welcome-admin" icon="person-circle-outline" label={t('welcome.admin')} onPress={() => finish('admin')} />
          <ChoiceCard testID="welcome-congregant" icon="people-outline" label={t('welcome.congregant')} onPress={() => finish('congregant')} />
          <Button kind="quiet" icon="language-outline" label={t('welcome.changeLanguage')} onPress={() => setStep('language')} />
        </>
      ) : null}

      {step === 'join' ? (
        <>
          <AppText variant="muted">{t('welcome.joinHelp')}</AppText>
          <JoinForm onJoined={() => finish('volunteer')} />
          <Button kind="quiet" label={t('common.back')} onPress={() => setStep('who')} />
        </>
      ) : null}
    </Screen>
  );
}
