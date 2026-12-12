import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { planHelpNow, INCIDENT_TYPES, type IncidentType } from '@hirasa/shared';
import { PracticeBanner } from '@/components/practice-banner';
import { AppText, Button, ChoiceCard, Screen, type IconName } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { openEmergencyDialer } from '@/lib/dialer';

const ICONS: Record<IncidentType, IconName> = {
  armed: 'shield-outline',
  medical: 'medkit-outline',
  suspicious: 'eye-outline',
  fire: 'flame-outline',
  threat: 'mail-unread-outline',
};

/** Step 1 of Help now: "What's happening?" */
export default function HelpNow() {
  const { t } = useTranslation();
  const { practice } = useApp();

  const choose = (type: IncidentType) => {
    const plan = planHelpNow({ type, practice });
    if (plan.next === 'threat-form') {
      router.push('/help/threat');
      return;
    }
    // Open the phone's own dialer right away (never in practice mode), then show "What to say".
    openEmergencyDialer(plan);
    router.push({ pathname: '/help/call', params: { type } });
  };

  return (
    <>
      <PracticeBanner />
      <Screen>
        <AppText variant="title">{t('help.title')}</AppText>
        <AppText variant="muted">{t('help.subtitle')}</AppText>
        {INCIDENT_TYPES.map((type) => (
          <ChoiceCard key={type} testID={`help-type-${type}`} label={t(`help.types.${type}`)} icon={ICONS[type]} onPress={() => choose(type)} />
        ))}
        <AppText variant="small">{t('common.notAReplacement')}</AppText>
        <Button kind="quiet" label={t('common.cancel')} onPress={() => router.back()} />
      </Screen>
    </>
  );
}
