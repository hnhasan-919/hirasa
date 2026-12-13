import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, coverage, minTap, spacing, type Service } from '@hirasa/shared';
import { useApp } from '@/lib/app-state';
import { clock, dayLabel, isOver, serviceTitle } from '@/lib/team';
import { AppText, Button, Note, Row } from './ui';

/** A small outlined label (risk level, "you"). Text, not color alone. */
export function Tag({ label, strong }: { label: string; strong?: boolean }) {
  return (
    <View style={{ borderWidth: 1, borderColor: strong ? colors.text : colors.border, backgroundColor: strong ? colors.text : 'transparent', paddingHorizontal: spacing.sm, paddingVertical: 2 }}>
      <AppText variant="label" style={{ color: strong ? colors.onPrimary : colors.text }}>{label}</AppText>
    </View>
  );
}

function ServiceRow({ s }: { s: Service }) {
  const { t, i18n } = useTranslation();
  const { schedule, shifts, myId, rtl } = useApp();
  const c = coverage(s, schedule.posts, shifts);
  const mine = shifts.some((x) => x.serviceId === s.id && x.memberId === myId);
  const full = c.filled >= c.required;
  return (
    <Pressable
      testID={`service-${s.id}`}
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/service', params: { id: s.id } })}
      style={({ pressed }) => ({ minHeight: minTap + 16, paddingVertical: spacing.sm, borderBottomWidth: 1, borderColor: colors.border, opacity: pressed ? 0.7 : 1, gap: spacing.xs })}>
      <Row>
        <AppText variant="label" style={{ minWidth: 72 }}>{clock(s.time, i18n.language)}</AppText>
        <AppText style={{ flex: 1 }}>{serviceTitle(s, t)}</AppText>
        <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.label} />
      </Row>
      <Row style={{ flexWrap: 'wrap' }}>
        <Tag label={t(`risk.${s.risk}`)} strong={s.risk === 'high'} />
        {mine ? <Tag label={`✓ ${t('schedule.you')}`} /> : null}
        <AppText variant="small" style={{ color: full ? colors.successText : colors.text }}>
          {full ? `✓ ${t('schedule.allFilled')}` : t('schedule.coverage', { filled: c.filled, required: c.required })}
        </AppText>
      </Row>
    </Pressable>
  );
}

/** The next 7 days of services, grouped by day, with how many posts are filled. */
export function ScheduleList() {
  const { t, i18n } = useTranslation();
  const { services, schedule, shifts, daysState, usingSample, refreshTeam } = useApp();
  const upcoming = services.filter((s) => !isOver(s));
  const week = upcoming.reduce(
    (acc, s) => {
      const c = coverage(s, schedule.posts, shifts);
      return { filled: acc.filled + c.filled, required: acc.required + c.required };
    },
    { filled: 0, required: 0 },
  );
  const byDay = new Map<string, Service[]>();
  for (const s of upcoming) byDay.set(s.date, [...(byDay.get(s.date) ?? []), s]);

  if (daysState === 'loading') return <Note icon="time-outline">{t('schedule.loading')}</Note>;
  if (daysState !== 'ready') {
    return (
      <>
        <Note icon="cloud-offline-outline" tone="warn">{t('schedule.offline')}</Note>
        <Button kind="quiet" icon="refresh-outline" label={t('common.tryAgain')} onPress={refreshTeam} />
      </>
    );
  }
  return (
    <View style={{ gap: spacing.md }}>
      {usingSample ? <Note icon="information-circle-outline">{t('schedule.sample')}</Note> : null}
      <AppText variant="heading" testID="week-coverage">{t('schedule.weekCoverage', week)}</AppText>
      {[...byDay.entries()].map(([date, list]) => (
        <View key={date} style={{ gap: spacing.xs }}>
          <AppText variant="label">{dayLabel(date, t, i18n.language)}</AppText>
          {list.map((s) => (
            <ServiceRow key={s.id} s={s} />
          ))}
        </View>
      ))}
    </View>
  );
}
