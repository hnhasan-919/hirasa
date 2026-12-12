import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, planHelpNow, radius, spacing, ThreatChannelSchema, type ThreatChannel } from '@hirasa/shared';
import { PracticeBanner } from '@/components/practice-banner';
import { AppText, Button, Card, ChoiceCard, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { useFonts } from '@/lib/typography';
import { openEmergencyDialer } from '@/lib/dialer';

const CHANNEL_ICONS = { call: 'call-outline', letter: 'mail-outline', email: 'at-outline', online: 'globe-outline', inPerson: 'person-outline' } as const;

/** "We received a threat": skips 911 unless someone is in danger right now. */
export default function ThreatScreen() {
  const { t } = useTranslation();
  const { practice, rtl, addIncident } = useApp();
  const f = useFonts();
  const [danger, setDanger] = useState<boolean | null>(null);
  const [channel, setChannel] = useState<ThreatChannel | null>(null);
  const [details, setDetails] = useState('');
  const [saved, setSaved] = useState(false);

  const dangerNow = () => {
    const plan = planHelpNow({ type: 'threat', practice, immediateDanger: true });
    openEmergencyDialer(plan);
    router.replace({ pathname: '/help/call', params: { type: 'threat', danger: '1' } });
  };

  return (
    <>
      <PracticeBanner />
      <Screen>
        <AppText variant="muted">{t('threat.intro')}</AppText>
        <Card>
          <AppText variant="heading">{t('threat.dangerQuestion')}</AppText>
          <Button testID="threat-danger-yes" kind="help" icon="call" label={t('threat.dangerYes')} onPress={dangerNow} />
          <Button testID="threat-danger-no" kind="quiet" label={t('threat.dangerNo')} onPress={() => setDanger(false)} />
        </Card>

        {danger === false ? (
          <>
            <AppText variant="heading">{t('threat.howQuestion')}</AppText>
            {ThreatChannelSchema.options.map((c) => (
              <ChoiceCard key={c} label={t(`threat.channels.${c}`)} icon={CHANNEL_ICONS[c]} selected={channel === c} onPress={() => setChannel(c)} />
            ))}

            <AppText variant="heading">{t('threat.details')}</AppText>
            <AppText variant="small">{t('threat.detailsHint')}</AppText>
            <TextInput
              multiline
              value={details}
              onChangeText={setDetails}
              accessibilityLabel={t('threat.details')}
              style={{
                minHeight: 120,
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: 1,
                borderRadius: radius.md,
                padding: spacing.md,
                fontSize: 17,
                fontFamily: f.body,
                color: colors.text,
                textAlign: rtl ? 'right' : 'left',
                textAlignVertical: 'top',
              }}
            />

            <Card tone="sage">
              <AppText variant="heading">{t('threat.nextSteps')}</AppText>
              <AppText>• {t('threat.stepPolice')}</AppText>
              <AppText>• {t('threat.stepFbi')}</AppText>
              <AppText>• {t('threat.stepCair')}</AppText>
            </Card>

            {saved ? (
              <>
                <AppText style={{ color: colors.successText }}>{t('threat.saved')}</AppText>
                <Button icon="list-outline" label={t('call.nextCalls')} onPress={() => router.push({ pathname: '/help/next', params: { type: 'threat' } })} />
              </>
            ) : (
              <Button
                icon="save-outline"
                label={t('threat.save')}
                onPress={() => {
                  addIncident({ type: 'threat', channel: channel ?? undefined, description: details.trim(), practice });
                  setSaved(true);
                }}
              />
            )}
          </>
        ) : null}
      </Screen>
    </>
  );
}
