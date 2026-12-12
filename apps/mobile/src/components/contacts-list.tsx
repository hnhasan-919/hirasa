import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { colors, type Contact } from '@hirasa/shared';
import { useApp } from '@/lib/app-state';
import { callContact } from '@/lib/dialer';
import { AppText, Button, Card, Note, Row } from './ui';

/** The contacts directory. Stored on the phone, so it works offline. */
export function ContactsList({ editable = false }: { editable?: boolean }) {
  const { t, i18n } = useTranslation();
  const { contacts, practice } = useApp();
  const [note, setNote] = useState<string | null>(null);

  const reach = async (c: Contact) => {
    if (c.phone) {
      const r = await callContact(c.phone, practice);
      if (r === 'practice') setNote(t('call.practiceCalled'));
    } else if (c.url) {
      Linking.openURL(c.url); // opening a website contacts no one
    } else if (c.email) {
      if (practice) setNote(t('call.practiceCalled'));
      else Linking.openURL(`mailto:${c.email}`);
    }
  };

  return (
    <>
      {note ? <Note icon="information-circle-outline">{note}</Note> : null}
      {contacts.length === 0 ? (
        <Card>
          <AppText>{t('contacts.empty')}</AppText>
          <AppText variant="small">{editable ? t('contacts.emptyAdmin') : t('contacts.emptyVolunteer')}</AppText>
        </Card>
      ) : null}
      {contacts.map((c) => (
        <Card key={c.id}>
          <AppText variant="label">{t(`next.${c.kind}`)}</AppText>
          <Row style={{ justifyContent: 'space-between' }}>
            <AppText variant="heading" style={{ flex: 1 }}>{c.name}</AppText>
          </Row>
          <AppText variant="small" style={{ color: c.verifiedAt ? colors.successText : colors.cautionText }}>
            {c.verifiedAt
              ? t('next.verifiedBy', { name: c.verifiedBy ?? t('roles.admin'), date: new Date(c.verifiedAt).toLocaleDateString(i18n.language) })
              : t('next.notVerified')}
          </AppText>
          {c.phone || c.url || c.email ? (
            <Button kind="quiet" icon={c.phone ? 'call-outline' : c.email ? 'mail-outline' : 'open-outline'} label={c.phone ?? c.url ?? c.email ?? ''} onPress={() => reach(c)} />
          ) : null}
          {editable ? <Button kind="quiet" icon="create-outline" label={t('common.edit')} testID={`edit-${c.id}`} onPress={() => router.push({ pathname: '/contact', params: { id: c.id } })} /> : null}
        </Card>
      ))}
    </>
  );
}
