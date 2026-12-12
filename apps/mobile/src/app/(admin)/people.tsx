import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { TeamCodeCard } from '@/components/team-code';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

export default function People() {
  const { t } = useTranslation();
  const { usingSample } = useApp();
  return (
    <Screen>
      <AppText variant="heading">{t('people.invite')}</AppText>
      {usingSample ? (
        <Card>
          <AppText variant="small">{t('setup.usingSampleHelp')}</AppText>
          <Button icon="business-outline" label={t('setup.start')} onPress={() => router.push('/setup')} />
        </Card>
      ) : (
        <TeamCodeCard />
      )}
      <Card>
        <AppText variant="small">{t('screens.people')}</AppText>
        <AppText variant="small">{t('common.comingSoon')}</AppText>
      </Card>
    </Screen>
  );
}
