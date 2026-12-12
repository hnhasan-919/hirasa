import { useTranslation } from 'react-i18next';
import { AppText, Card, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

export default function AdminHome() {
  const { t } = useTranslation();
  const { mosque, incidents } = useApp();
  return (
    <Screen>
      <Card tone="sage">
        <AppText variant="title">{t('common.welcome')}</AppText>
        <AppText variant="muted">{mosque.name} · {t('common.sampleData')}</AppText>
      </Card>
      <Card>
        <AppText>{t('screens.home')}</AppText>
        <AppText variant="small">{t('common.comingSoon')}</AppText>
      </Card>
      {incidents.length > 0 ? (
        <Card tone="sand">
          <AppText variant="heading">{t('tabs.incidents')}: {incidents.length}</AppText>
        </Card>
      ) : null}
      <AppText variant="small">{t('common.notAReplacement')}</AppText>
    </Screen>
  );
}
