import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { incidentTypeForReport, REPORT_KINDS, spacing, type ReportKind } from '@hirasa/shared';
import { SyncNote } from '@/components/sync-note';
import { AppText, Button, Chip, Chips, ChoiceCard, Field, Note, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import type { LocalIncident } from '@/lib/sync';

const KIND_ICONS = { person: 'walk-outline', item: 'bag-outline', vehicle: 'car-outline', harassment: 'chatbox-ellipses-outline', other: 'ellipsis-horizontal-outline' } as const;
const ELSEWHERE = '__elsewhere__';

/** Volunteer report in three steps: what, where, what happened. */
export default function Report() {
  const { t } = useTranslation();
  const { mosque, post, practice, addIncident } = useApp();
  const [kind, setKind] = useState<ReportKind | null>(null);
  const [where, setWhere] = useState<string | null>(post);
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<LocalIncident | null>(null);

  const send = () => {
    if (!kind) return setError(t('report.pickKind'));
    setError(null);
    setSaved(
      addIncident({
        type: incidentTypeForReport(kind),
        source: 'report',
        reportKind: kind,
        entrance: where && where !== ELSEWHERE ? where : undefined,
        description: details.trim(),
        practice,
      }),
    );
  };

  if (saved) {
    return (
      <Screen>
        <View style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl }}>
          <AppText variant="title" align="center">{t('report.thanks')}</AppText>
        </View>
        {saved.practice ? <Note icon="phone-portrait-outline">{t('sync.practiceLocal')}</Note> : <SyncNote />}
        <Button
          kind="quiet"
          label={t('report.another')}
          onPress={() => {
            setSaved(null);
            setKind(null);
            setDetails('');
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Note icon="alert-circle-outline" tone="warn">{t('report.dangerNote')}</Note>
      <Button kind="help" icon="hand-left-outline" label={t('help.button')} onPress={() => router.push('/help')} />

      <AppText variant="label">01 · {t('report.what')}</AppText>
      {REPORT_KINDS.map((k) => (
        <ChoiceCard key={k} testID={`report-kind-${k}`} icon={KIND_ICONS[k]} label={t(`report.kinds.${k}`)} selected={kind === k} onPress={() => setKind(k)} />
      ))}

      <AppText variant="label">02 · {t('report.where')}</AppText>
      <Chips>
        {mosque.entrances.map((e) => (
          <Chip key={e} label={e} selected={where === e} onPress={() => setWhere(e)} />
        ))}
        <Chip label={t('report.elsewhere')} selected={where === ELSEWHERE} onPress={() => setWhere(ELSEWHERE)} />
      </Chips>

      <Field testID="report-details" label={`03 · ${t('report.details')}`} help={t('report.detailsHint')} value={details} onChangeText={setDetails} multiline maxLength={2000} placeholder={t('report.detailsPlaceholder')} />

      {error ? <Note icon="alert-circle-outline" tone="warn">{error}</Note> : null}
      <Button testID="report-send" icon="send-outline" label={t('report.send')} onPress={send} />
    </Screen>
  );
}
