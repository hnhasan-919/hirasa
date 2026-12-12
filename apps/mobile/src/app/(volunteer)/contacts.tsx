import { useTranslation } from 'react-i18next';
import { ContactsList } from '@/components/contacts-list';
import { AppText, Screen } from '@/components/ui';

export default function Contacts() {
  const { t } = useTranslation();
  return (
    <Screen>
      <AppText variant="muted">{t('contacts.intro')}</AppText>
      <ContactsList />
    </Screen>
  );
}
