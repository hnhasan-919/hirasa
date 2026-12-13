import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, coverage, RISKS, spacing, type Risk } from '@hirasa/shared';
import { Tag } from '@/components/schedule-list';
import { AppText, Button, Card, Chip, Chips, Note, Row, Screen } from '@/components/ui';
import { useApp, type ClaimResult } from '@/lib/app-state';
import { clock, dayLabel, serviceTitle } from '@/lib/team';

type Msg = { text: string; tone: 'good' | 'warn' | 'muted' } | null;

/** One service: its posts, who is on each, and (for admins) risk level and assignments. */
export default function ServiceScreen() {
  const { t, i18n } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const app = useApp();
  const { role, services, schedule, shifts, members, myId, saveSchedule, claimShift, releaseShift, assignShift } = app;
  const [msg, setMsg] = useState<Msg>(null);
  const [assigning, setAssigning] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const s = services.find((x) => x.id === id);
  const isAdmin = role === 'admin';

  if (!s) {
    return (
      <Screen>
        <Note icon="calendar-outline">{t('schedule.notFound')}</Note>
      </Screen>
    );
  }
  const c = coverage(s, schedule.posts, shifts);
  const shown = schedule.posts.filter((p, i) => i < s.postsRequired || c.byPost[p]);
  const iHaveOne = shifts.some((x) => x.serviceId === s.id && x.memberId === myId);

  const run = async (fn: () => Promise<string>, okText: string) => {
    if (busy) return;
    setBusy(true);
    const r = await fn();
    setBusy(false);
    if (r === 'ok') return setMsg({ text: okText, tone: 'good' });
    const why: Record<string, string> = {
      lessons: t('schedule.lessonsFirst'),
      noName: t('schedule.nameFirst'),
      noTeam: t('schedule.joinFirst'),
      offline: t('schedule.needsSignal'),
    };
    setMsg({ text: why[r] ?? t(`sync.${r}`), tone: 'warn' });
  };

  const setRisk = (risk: Risk) => saveSchedule({ ...schedule, overrides: { ...schedule.overrides, [s.id]: risk } });

  return (
    <Screen>
      <Stack.Screen options={{ title: serviceTitle(s, t) }} />
      <View style={{ gap: spacing.xs }}>
        <AppText variant="label">{dayLabel(s.date, t, i18n.language)} · {clock(s.time, i18n.language)}</AppText>
        <AppText variant="title">{serviceTitle(s, t)}</AppText>
        <Row style={{ flexWrap: 'wrap' }}>
          <Tag label={t(`risk.${s.risk}`)} strong={s.risk === 'high'} />
          <AppText variant="small">{c.filled >= c.required ? `✓ ${t('schedule.allFilled')}` : t('schedule.coverage', { filled: c.filled, required: c.required })}</AppText>
        </Row>
      </View>

      {msg ? <Note icon={msg.tone === 'good' ? 'checkmark-circle-outline' : 'alert-circle-outline'} tone={msg.tone}>{msg.text}</Note> : null}

      {!isAdmin && !app.readyForShifts ? (
        <Card>
          <AppText variant="small">{t('schedule.lessonsFirst')}</AppText>
          <Button kind="quiet" icon="book-outline" label={t('tabs.learn')} onPress={() => router.navigate('/learn')} />
        </Card>
      ) : null}

      <AppText variant="label">{t('schedule.posts')}</AppText>
      <View>
        {shown.map((post) => {
          const sh = c.byPost[post];
          const mine = sh?.memberId === myId;
          return (
            <View key={post} testID={`post-row-${post}`} style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderColor: colors.border, gap: spacing.sm }}>
              <Row>
                <AppText style={{ flex: 1 }}>{post}</AppText>
                <AppText variant="label" style={{ color: sh ? colors.text : colors.label }}>
                  {sh ? (mine ? t('schedule.you') : sh.memberName) : t('schedule.open')}
                </AppText>
              </Row>
              {!isAdmin && !sh && !iHaveOne && app.readyForShifts ? (
                <Button testID={`claim-${post}`} icon="hand-left-outline" label={t('schedule.claim')} onPress={() => run(() => claimShift(s.id, post) as Promise<ClaimResult>, t('schedule.claimed'))} />
              ) : null}
              {!isAdmin && mine ? (
                <Button testID={`release-${post}`} kind="quiet" label={t('schedule.release')} onPress={() => run(() => releaseShift(s.id, post), t('schedule.released'))} />
              ) : null}
              {isAdmin ? (
                assigning === post ? (
                  <View style={{ gap: spacing.sm }}>
                    <AppText variant="small">{t('schedule.assignTo')}</AppText>
                    {members.length === 0 ? <AppText variant="small">{t('schedule.noVolunteers')}</AppText> : null}
                    <Chips>
                      {members.map((m) => (
                        <Chip
                          key={m.id}
                          testID={`assign-${post}-${m.id}`}
                          label={m.name}
                          selected={sh?.memberId === m.id}
                          onPress={() => {
                            setAssigning(null);
                            run(() => assignShift(s.id, post, m.id), t('scheduleSettings.saved'));
                          }}
                        />
                      ))}
                      {sh ? <Chip label={t('schedule.unassign')} onPress={() => { setAssigning(null); run(() => assignShift(s.id, post, null), t('scheduleSettings.saved')); }} /> : null}
                    </Chips>
                  </View>
                ) : (
                  <Button testID={`assign-${post}`} kind="quiet" icon="person-add-outline" label={t('schedule.assign')} onPress={() => setAssigning(post)} />
                )
              ) : null}
            </View>
          );
        })}
      </View>

      {isAdmin ? (
        <Card>
          <AppText variant="label">{t('schedule.riskForThis')}</AppText>
          <AppText variant="small">{t('schedule.riskHelp')}</AppText>
          <Chips>
            {RISKS.map((r) => (
              <Chip key={r} testID={`risk-${r}`} label={t(`risk.${r}`)} selected={s.risk === r} onPress={() => setRisk(r)} />
            ))}
          </Chips>
        </Card>
      ) : null}

    </Screen>
  );
}
