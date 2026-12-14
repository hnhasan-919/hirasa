import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { colors, IncidentWriteUpSchema, POLICE_STATUSES, type IncidentWriteUp } from '@hirasa/shared';
import { SyncNote } from '@/components/sync-note';
import { AppText, Button, Card, Chip, Chips, Field, Note, Screen, Section } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import type { EmailResult } from '@/lib/app-state';
import { canMakePdf, makePdf } from '@/lib/export-pdf';
import { incidentHtml, incidentTitle } from '@/lib/incident-pdf';

const NO_PLACE = '__none__';
type Text = 'people' | 'actions' | 'policeReport' | 'injuries' | 'damage' | 'followUp' | 'writtenBy';

/** Admin: one incident — what happened, the write-up, and a PDF for the masjid's records. */
export default function IncidentScreen() {
  const { t, i18n } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { incidents, mosque, rtl, updateIncident, setIncidentStatus, adminEmail, emailIncident } = useApp();
  const i = incidents.find((x) => x.id === id);

  const [description, setDescription] = useState(i?.description ?? '');
  const [where, setWhere] = useState<string>(i?.entrance ?? NO_PLACE);
  const [w, setW] = useState<IncidentWriteUp>(() => IncidentWriteUpSchema.parse(i?.writeUp ?? {}));
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sendMsg, setSendMsg] = useState<{ text: string; good: boolean } | null>(null);

  if (!i) return <Screen><Note icon="alert-circle-outline">{t('incident.notFound')}</Note></Screen>;

  const edit = <K extends keyof IncidentWriteUp>(k: K, v: IncidentWriteUp[K]) => {
    setW((cur) => ({ ...cur, [k]: v }));
    setDirty(true);
    setMsg(null);
  };
  const field = (k: Text, multiline = true, help?: string) => (
    <Field
      testID={`wu-${k}`}
      label={t(`incident.${k}`)}
      help={help}
      value={w[k]}
      onChangeText={(v) => edit(k, v)}
      multiline={multiline}
      maxLength={k === 'actions' ? 2000 : k === 'people' || k === 'followUp' ? 1000 : k === 'policeReport' || k === 'writtenBy' ? 60 : 500}
    />
  );

  /** Saves what's on screen and returns the record as it now stands (for the PDF). */
  const save = async () => {
    const writeUp = { ...w, updatedAt: new Date().toISOString() };
    const patch = { description: description.trim(), entrance: where === NO_PLACE ? null : where, writeUp };
    await updateIncident(i.id, patch);
    setW(writeUp);
    setDirty(false);
    setMsg(t('incident.saved'));
    return { ...i, ...patch, entrance: patch.entrance ?? undefined };
  };

  const date = new Date(i.createdAt).toLocaleDateString(i18n.language, { dateStyle: 'medium' });
  const subject = t('incident.emailSubject', { masjid: mosque.name, date });

  /** Saves any changes, makes the PDF on the phone, and the server emails it to the admin. */
  const sendReport = async () => {
    setSending(true);
    setSendMsg(null);
    const rec = dirty ? await save() : i;
    const pdf = await makePdf(incidentHtml({ incident: rec, mosque, t, lang: i18n.language, rtl }));
    const r: EmailResult | 'noPdf' = pdf ? await emailIncident(i.id, { pdf, subject, text: t('incident.emailBody') }) : 'noPdf';
    setSending(false);
    setSendMsg(
      r === 'sent'
        ? { text: t('incident.emailSent', { email: adminEmail }), good: true }
        : { text: r === 'noPdf' ? t('incident.exportFailed') : r === 'noEmail' || r === 'emailNotSetUp' || r === 'noTeam' ? t(`incident.${r}`) : t(`sync.${r}`), good: false },
    );
  };

  const places = Array.from(new Set([...mosque.entrances, ...(i.entrance ? [i.entrance] : [])]));

  return (
    <>
      <Stack.Screen options={{ title: incidentTitle(i, t) }} />
      <Screen>
        {i.practice ? <Note icon="school-outline" tone="warn">{t('incident.practiceNote')}</Note> : null}
        <AppText variant="small">
          {new Date(i.createdAt).toLocaleString(i18n.language, { dateStyle: 'full', timeStyle: 'short' })} ·{' '}
          {i.source === 'report' ? t('incidents.fromReport') : t('incidents.fromHelp')} ·{' '}
          {i.status === 'resolved' ? t('incidents.resolved') : t('incidents.open')}
        </AppText>

        <Section number="01" title={t('incident.whatHappened')}>
          <Field
            testID="incident-description"
            label={t('incident.whatHappened')}
            help={t('incident.appearanceNote')}
            value={description}
            onChangeText={(v) => {
              setDescription(v);
              setDirty(true);
              setMsg(null);
            }}
            multiline
            maxLength={2000}
          />
          <AppText variant="label">{t('incident.where')}</AppText>
          <Chips>
            {places.map((e) => (
              <Chip key={e} label={e} selected={where === e} onPress={() => { setWhere(e); setDirty(true); }} />
            ))}
            <Chip label={t('incident.notRecorded')} selected={where === NO_PLACE} onPress={() => { setWhere(NO_PLACE); setDirty(true); }} />
          </Chips>
        </Section>

        <Section number="02" title={t('incident.writeUp')}>
          <AppText variant="muted">{t('incident.writeUpHint')}</AppText>
          {field('people', true, t('incident.peopleHint'))}
          {field('actions', true, t('incident.actionsHint'))}
          <AppText variant="label">{t('incident.police')}</AppText>
          <Chips>
            {POLICE_STATUSES.map((p) => (
              <Chip key={p} testID={`wu-police-${p}`} label={t(`incident.policeStatus.${p}`)} selected={w.police === p} onPress={() => edit('police', w.police === p ? undefined : p)} />
            ))}
          </Chips>
          {w.police && w.police !== 'notCalled' ? field('policeReport', false) : null}
          {field('injuries', true, t('incident.injuriesHint'))}
          {field('damage')}
          {field('followUp')}
          {field('writtenBy', false)}
        </Section>

        {msg ? <AppText style={{ color: msg === t('incident.saved') ? colors.successText : colors.cautionText }}>{msg}</AppText> : null}
        <Button testID="incident-save" icon="save-outline" label={t('incident.save')} onPress={save} />
        {!dirty && msg === t('incident.saved') && !i.practice ? <SyncNote /> : null}

        <Section number="03" title={t('incident.export')}>
          {i.practice ? (
            <Note icon="phone-portrait-outline">{t('incident.practiceNoEmail')}</Note>
          ) : !adminEmail ? (
            <>
              <Note icon="mail-outline" tone="warn">{t('incident.addEmail')}</Note>
              <Button testID="incident-add-email" kind="quiet" icon="create-outline" label={t('incident.addEmailButton')} onPress={() => router.push('/setup?step=details')} />
            </>
          ) : !canMakePdf() ? (
            <Note icon="phone-portrait-outline">{t('incident.phoneOnly')}</Note>
          ) : (
            <>
              <AppText variant="muted">{t('incident.exportHint', { email: adminEmail })}</AppText>
              <Button
                testID="incident-email"
                kind="quiet"
                icon="mail-outline"
                label={sending ? t('incident.sending') : t('incident.emailPdf')}
                onPress={() => (sending ? undefined : sendReport())}
              />
            </>
          )}
          {sendMsg ? <AppText testID="incident-email-result" style={{ color: sendMsg.good ? colors.successText : colors.cautionText }}>{sendMsg.text}</AppText> : null}
        </Section>

        <Card tone="surface">
          <Button
            testID="incident-status"
            kind="quiet"
            icon={i.status === 'open' ? 'checkmark-done-outline' : 'refresh-outline'}
            label={i.status === 'open' ? t('incidents.resolve') : t('incidents.reopen')}
            onPress={() => setIncidentStatus(i.id, i.status === 'open' ? 'resolved' : 'open')}
          />
        </Card>
      </Screen>
    </>
  );
}
