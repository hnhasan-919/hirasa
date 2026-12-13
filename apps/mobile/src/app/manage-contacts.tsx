import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ContactsList } from '@/components/contacts-list';
import { SyncNote } from '@/components/sync-note';
import { AppText, Button, Screen } from '@/components/ui';

/** Admin: add, check and edit the masjid's contacts. */
export default function ManageContacts() {
  const { t } = useTranslation();
  return (
    <Screen>
      <AppText variant="muted">{t('contacts.intro')}</AppText>
      <SyncNote />
      <Button icon="add" label={t('contacts.add')} testID="add-contact" onPress={() => router.push('/contact')} />
      <Button kind="quiet" icon="search-outline" label={t('onboarding.findContacts')} testID="find-contacts" onPress={() => router.push({ pathname: '/setup', params: { step: 'contacts' } })} />
      <ContactsList editable />
    </Screen>
  );
}
