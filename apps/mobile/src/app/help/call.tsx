import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { callScriptLines, colors, IncidentTypeSchema, planHelpNow, spacing } from '@hirasa/shared';
import { PracticeBanner } from '@/components/practice-banner';
import { AppText, Button, Card, ChoiceCard, Row, Screen } from '@/components/ui';
import { sendTeamAlert } from '@/lib/alerts';
import { useApp } from '@/lib/app-state';
import { openEmergencyDialer, type DialResult } from '@/lib/dialer';

/** Wraps inserted names/addresses in Unicode isolates so English text reads correctly inside Arabic sentences (and vice versa). */
function isolate(values: Record<string, string | number>) {
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, `\u2068${v}\u2069`]));
}

/** Step 2: call 911 through the phone's dialer, with a calm "What to say" script. */
export default function CallScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ type: string; danger?: string }>();
  const type = IncidentTypeSchema.catch('armed').parse(params.type);
  const { practice, mosque } = useApp();
  const plan = useMemo(() => planHelpNow({ type, practice, immediateDanger: params.danger === '1' }), [type, practice, params.danger]);

  const [entrance, setEntrance] = useState(mosque.entrances[0]);
  const [headcount, setHeadcount] = useState(mosque.typicalHeadcount);
  const [dial, setDial] = useState<DialResult | null>(null);

  // Alert the on-duty team and admins once, at the same time the call starts.
  const alerted = useRef(false);
  useEffect(() => {
    if (alerted.current) return;
    alerted.current = true;
    sendTeamAlert(plan, entrance);
  }, [plan, entrance]);

  const lines = callScriptLines({
    mosqueName: mosque.name,
    address: mosque.address,
    crossStreet: mosque.crossStreet,
    entrance,
    headcount,
    what: t(`help.types.${type}`),
  });

  return (
    <>
      <PracticeBanner />
      <Screen>
        <Button
          testID="call-911"
          kind="help"
          icon="call"
          label={practice ? t('call.practiceCallButton') : t('call.callButton')}
          onPress={async () => setDial(await openEmergencyDialer(plan))}
        />
        {dial === 'practice' ? <AppText variant="small">{t('call.practiceCalled')}</AppText> : null}
        {dial === 'failed' ? (
          <Card tone="clay">
            <AppText>{t('call.dialFailed')}</AppText>
          </Card>
        ) : null}

        <Card tone="sage">
          <AppText variant="heading">{t('call.whatToSay')}</AppText>
          {lines.map((l) => (
            <AppText key={l.key} testID={`script-${l.key}`} style={{ fontSize: 19, lineHeight: 28 }}>
              {t(l.key, isolate(l.values))}
            </AppText>
          ))}
        </Card>

        <AppText variant="heading">{t('call.entrance')}</AppText>
        {mosque.entrances.map((e) => (
          <ChoiceCard key={e} label={e} icon={e === entrance ? 'radio-button-on' : 'radio-button-off'} selected={e === entrance} onPress={() => setEntrance(e)} />
        ))}

        <Card>
          <AppText variant="heading">{t('call.headcount')}</AppText>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Button kind="quiet" icon="remove" label={t('call.fewer')} onPress={() => setHeadcount((h) => Math.max(0, h - 10))} />
            </View>
            <AppText variant="title" style={{ minWidth: 72, textAlign: 'center' }}>{headcount}</AppText>
            <View style={{ flex: 1 }}>
              <Button kind="quiet" icon="add" label={t('call.more')} onPress={() => setHeadcount((h) => h + 10)} />
            </View>
          </Row>
        </Card>

        <Row style={{ gap: spacing.sm }}>
          <Ionicons name="people-circle-outline" size={24} color={colors.successText} />
          <AppText style={{ flex: 1, color: colors.successText }}>
            {practice ? t('call.teamAlertedPractice') : t('call.teamAlerted')}
          </AppText>
        </Row>

        <AppText variant="heading">{t('call.afterCall')}</AppText>
        <Button kind="primary" icon="list-outline" label={t('call.nextCalls')} onPress={() => router.push({ pathname: '/help/next', params: { type } })} />
        <AppText variant="small">{t('common.notAReplacement')}</AppText>
      </Screen>
    </>
  );
}
