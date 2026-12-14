import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { colors, IncidentTypeSchema, type Contact } from '@hirasa/shared';
import { PracticeBanner } from '@/components/practice-banner';
import { AppText, Button, Card, Chip, Chips, Field, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { callContact } from '@/lib/dialer';

/** Step 3: the calls to make once everyone is safe. */
export default function NextCalls() {
  const { t, i18n } = useTranslation();
  const params = useLocalSearchParams<{ type?: string }>();
  const type = IncidentTypeSchema.catch('suspicious').parse(params.type);
  const { contacts, practice, addIncident, mosque } = useApp();
  const [note, setNote] = useState<string | null>(null);
  const [recorded, setRecorded] = useState(false);
  const [writing, setWriting] = useState(false);
  const [details, setDetails] = useState('');
  const [where, setWhere] = useState<string | null>(null);

  const reach = async (c: Contact) => {
    if (c.phone) {
      const r = await callContact(c.phone, practice);
      if (r === 'practice') setNote(t('call.practiceCalled'));
      return;
    }
    if (c.url) {
      Linking.openURL(c.url); // opening a website contacts no one
      return;
    }
    if (c.email) {
      if (practice) setNote(t('call.practiceCalled'));
      else Linking.openURL(`mailto:${c.email}`);
    }
  };

  return (
    <>
      <PracticeBanner />
      <Screen>
        <AppText variant="muted">{t('next.subtitle')}</AppText>
        {note ? <AppText variant="small">{note}</AppText> : null}
        {contacts.map((c) => (
          <Card key={c.id}>
            <AppText variant="heading">{t(`next.${c.kind}`)}</AppText>
            <AppText>{c.name}</AppText>
            {c.kind === 'cisa' ? <AppText variant="small">{t('next.cisaHelp')}</AppText> : null}
            <AppText variant="small" style={{ color: c.verifiedBy ? colors.successText : colors.cautionText }}>
              {c.verifiedBy && c.verifiedAt
                ? t('next.verifiedBy', { name: c.verifiedBy, date: new Date(c.verifiedAt).toLocaleDateString(i18n.language) })
                : t('next.notVerified')}
            </AppText>
            <Button kind="quiet" icon={c.phone ? 'call-outline' : c.email ? 'mail-outline' : 'open-outline'} label={c.phone ?? c.url ?? c.email ?? ''} onPress={() => reach(c)} />
          </Card>
        ))}
        {recorded ? (
          <>
            <AppText style={{ color: colors.successText }}>{t('next.recordStarted')}</AppText>
            <Button label={t('common.done')} onPress={() => router.dismissTo('/')} />
          </>
        ) : writing ? (
          <Card>
            <AppText variant="heading">{t('next.startRecord')}</AppText>
            <Field
              testID="record-details"
              label={t('incident.whatHappened')}
              help={t('next.recordHint')}
              value={details}
              onChangeText={setDetails}
              multiline
              maxLength={2000}
            />
            <AppText variant="label">{t('incident.where')}</AppText>
            <Chips>
              {mosque.entrances.map((e) => (
                <Chip key={e} label={e} selected={where === e} onPress={() => setWhere(where === e ? null : e)} />
              ))}
            </Chips>
            <Button
              testID="record-save"
              icon="save-outline"
              label={t('next.saveRecord')}
              onPress={() => {
                addIncident({ type, description: details.trim(), entrance: where ?? undefined, practice });
                setRecorded(true);
              }}
            />
          </Card>
        ) : (
          <Button testID="record-start" icon="document-text-outline" label={t('next.startRecord')} onPress={() => setWriting(true)} />
        )}
      </Screen>
    </>
  );
}
