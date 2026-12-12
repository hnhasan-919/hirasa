import { useTranslation } from 'react-i18next';
import { Placeholder } from '@/components/placeholder';
import { AppText, Card } from '@/components/ui';
import { useApp } from '@/lib/app-state';

export default function Incidents() {
  const { t } = useTranslation();
  const { incidents } = useApp();
  return (
    <Placeholder screenKey="incidents" icon="document-text-outline">
      {incidents.map((i) => (
        <Card key={i.id} tone={i.practice ? 'blue' : 'sand'}>
          <AppText variant="heading">{t(`help.types.${i.type}`)}</AppText>
          <AppText variant="small">
            {new Date(i.createdAt).toLocaleString()} {i.practice ? `· ${t('settings.practice')}` : ''}
          </AppText>
          {i.description ? <AppText>{i.description}</AppText> : null}
        </Card>
      ))}
    </Placeholder>
  );
}
