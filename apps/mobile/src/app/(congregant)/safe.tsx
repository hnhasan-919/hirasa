import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppText, Button, Card, Screen } from '@/components/ui';

export default function ImSafe() {
  const { t } = useTranslation();
  const [checked, setChecked] = useState(false);
  return (
    <Screen>
      <Card>
        <AppText>{t('screens.safe')}</AppText>
        <AppText variant="small">{t('common.comingSoon')}</AppText>
      </Card>
      <Button label={t('tabs.safe')} icon={checked ? 'checkmark-circle' : 'heart-outline'} onPress={() => setChecked(true)} />
    </Screen>
  );
}
