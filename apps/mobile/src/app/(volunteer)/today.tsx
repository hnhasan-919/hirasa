import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, coverage, MemberNameSchema, minTap, spacing, TeamCodeSchema } from '@hirasa/shared';
import { AppText, Button, Card, Chip, Chips, Field, Note, Row, Rule, Screen } from '@/components/ui';
import { api, type Fail } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { nextPrayer, PRAYERS } from '@/lib/prayer';
import { clock, dayLabel, isOver, myShifts, serviceTitle } from '@/lib/team';
import { loadJSON, saveJSON } from '@/lib/storage';

const CHECKS = ['doors', 'kit', 'phone', 'help'] as const;
const PRAYER_CACHE = 'hirasa.prayer.v1';
type Cached = { date: string; lat: number | null; lng: number | null; timings: Record<string, string> | null };

function JoinTeam() {
  const { t } = useTranslation();
  const { joinTeam } = useApp();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const join = async () => {
    const parsed = TeamCodeSchema.safeParse(code);
    const n = MemberNameSchema.safeParse(name);
    setError(parsed.success ? null : t('today.badCode'));
    setNameError(n.success ? null : t('today.badName'));
    if (!parsed.success || !n.success) return;
    setBusy(true);
    const r = await joinTeam(parsed.data, n.data);
    setBusy(false);
    setError(r === 'ok' ? null : t(`sync.${r satisfies Fail}`));
  };
  return (
    <Card tone="surface">
      <AppText variant="heading">{t('today.joinTitle')}</AppText>
      <Field
        testID="join-code"
        label={t('today.joinHelp')}
        value={code}
        onChangeText={(v) => setCode(v.toUpperCase())}
        placeholder={t('today.codePlaceholder')}
        autoCapitalize="characters"
        autoCorrect={false}
        error={error}
        style={{ letterSpacing: 2, writingDirection: 'ltr' }}
      />
      <Field testID="join-name" label={t('today.nameLabel')} help={t('today.nameHelp')} value={name} onChangeText={setName} placeholder={t('today.namePlaceholder')} autoComplete="given-name" error={nameError} maxLength={40} />
      <Button testID="join-button" icon="people-outline" label={busy ? t('common.saving') : t('today.join')} onPress={join} />
    </Card>
  );
}

function PrayerTimes() {
  const { t } = useTranslation();
  const { mosque } = useApp();
  const lat = mosque.latitude ?? null;
  const lng = mosque.longitude ?? null;
  const [timings, setTimings] = useState<Record<string, string> | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (lat == null || lng == null) return;
    const date = new Date().toDateString();
    let live = true;
    (async () => {
      // Show today's saved times right away (works offline), then refresh.
      const cached = await loadJSON<Cached>(PRAYER_CACHE, { date: '', lat: null, lng: null, timings: null });
      const fresh = cached.date === date && cached.lat === lat && cached.lng === lng;
      if (fresh && cached.timings && live) setTimings(cached.timings);
      if (fresh) return;
      const r = await api.prayerTimes(lat, lng);
      if (!live) return;
      if (r.ok) {
        setTimings(r.data.timings);
        saveJSON(PRAYER_CACHE, { date, lat, lng, timings: r.data.timings });
      } else setFailed(true);
    })();
    return () => {
      live = false;
    };
  }, [lat, lng]);

  if (lat == null || lng == null) return <Note icon="time-outline">{t('today.prayerNoLocation')}</Note>;
  if (!timings) return failed ? <Note icon="cloud-offline-outline">{t('today.prayerOffline')}</Note> : null;
  const next = nextPrayer(timings, new Date());
  return (
    <View style={{ gap: spacing.xs }}>
      {PRAYERS.map((p) => (
        <Row key={p} style={{ justifyContent: 'space-between', paddingVertical: spacing.xs, borderBottomWidth: 1, borderColor: colors.border }}>
          <AppText style={{ flex: 1 }}>
            {t(`today.names.${p}`)}
            {p === next ? `  · ${t('today.next')}` : ''}
          </AppText>
          <AppText variant="label" style={{ color: p === next ? colors.text : colors.label }}>{timings[p]?.slice(0, 5)}</AppText>
        </Row>
      ))}
    </View>
  );
}

/** For volunteers who joined before Hirasa asked for names. */
function AddName() {
  const { t } = useTranslation();
  const { addName } = useApp();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    const n = MemberNameSchema.safeParse(name);
    if (!n.success) return setError(t('today.badName'));
    const r = await addName(n.data);
    setError(r === 'ok' ? null : t(`sync.${r}`));
  };
  return (
    <Card tone="surface">
      <AppText variant="heading">{t('today.addName')}</AppText>
      <Field testID="add-name" label={t('today.nameLabel')} help={t('today.nameHelp')} value={name} onChangeText={setName} placeholder={t('today.namePlaceholder')} error={error} maxLength={40} />
      <Button testID="add-name-save" icon="checkmark-outline" label={t('common.save')} onPress={save} />
    </Card>
  );
}

function ShiftCard() {
  const { t, i18n } = useTranslation();
  const { services, shifts, myId } = useApp();
  const [next] = myShifts(services, shifts, myId);
  if (!next) return <AppText variant="small">{t('today.noShift')}</AppText>;
  const { service, shift, partners } = next;
  return (
    <Card tone="sage">
      <AppText variant="label">{dayLabel(service.date, t, i18n.language)} · {clock(service.time, i18n.language)}</AppText>
      <AppText variant="heading" testID="my-shift">{serviceTitle(service, t)}</AppText>
      <Row>
        <Ionicons name="location-outline" size={18} color={colors.text} />
        <AppText style={{ flex: 1 }}>{shift.post}</AppText>
      </Row>
      <Row>
        <Ionicons name="people-outline" size={18} color={colors.text} />
        <AppText variant="small" style={{ flex: 1 }}>{partners.length ? t('today.partners', { names: partners.join(', ') }) : t('today.alone')}</AppText>
      </Row>
      <Button kind="quiet" label={t('common.edit')} icon="create-outline" onPress={() => router.push({ pathname: '/service', params: { id: service.id } })} />
    </Card>
  );
}

/** The next few services that still need someone. */
function OpenPosts() {
  const { t, i18n } = useTranslation();
  const { services, schedule, shifts, myId, readyForShifts } = useApp();
  const open = services
    .filter((s) => !isOver(s) && !shifts.some((x) => x.serviceId === s.id && x.memberId === myId))
    .map((s) => ({ s, c: coverage(s, schedule.posts, shifts) }))
    .filter(({ c }) => c.open.length > 0)
    .slice(0, 4);
  return (
    <View style={{ gap: spacing.sm }}>
      {!readyForShifts ? (
        <Card>
          <AppText variant="small">{t('schedule.lessonsFirst')}</AppText>
          <Button kind="quiet" icon="book-outline" label={t('tabs.learn')} onPress={() => router.navigate('/learn')} />
        </Card>
      ) : null}
      {open.length === 0 ? <AppText variant="small">{t('today.noOpen')}</AppText> : null}
      {open.map(({ s, c }) => (
        <Pressable
          key={s.id}
          testID={`open-${s.id}`}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/service', params: { id: s.id } })}
          style={{ minHeight: minTap + 8, borderBottomWidth: 1, borderColor: colors.border, paddingVertical: spacing.sm, gap: 2 }}>
          <AppText>{serviceTitle(s, t)}</AppText>
          <AppText variant="small">
            {dayLabel(s.date, t, i18n.language)} · {clock(s.time, i18n.language)} · {t('schedule.coverage', { filled: c.filled, required: c.required })}
          </AppText>
        </Pressable>
      ))}
      <Button kind="quiet" icon="calendar-outline" label={t('today.seeAll')} onPress={() => router.push('/week')} />
    </View>
  );
}

/** Volunteer home: join the team, see prayer times, choose a post, run the checklist. */
export default function Today() {
  const { t, i18n } = useTranslation();
  const { mosque, usingSample, team, me, schedule, refreshTeam, post, setPost, checklistDone, toggleChecklist } = useApp();
  useEffect(() => {
    refreshTeam();
  }, [refreshTeam]);
  const allDone = CHECKS.every((c) => checklistDone.includes(c));
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg }}>
        <AppText variant="label" align="center">{mosque.name}</AppText>
        <AppText variant="title" align="center">{new Date().toLocaleDateString(i18n.language, { weekday: 'long', month: 'long', day: 'numeric' })}</AppText>
        <Rule center />
        {usingSample ? <AppText variant="label" align="center">{t('common.sampleData')}</AppText> : null}
      </View>

      {!team ? <JoinTeam /> : null}
      {team && !me ? <AddName /> : null}

      {schedule.briefing ? (
        <Card tone="sand">
          <AppText variant="label">{t('today.briefing')}</AppText>
          <AppText testID="briefing-text">{schedule.briefing}</AppText>
        </Card>
      ) : null}

      <AppText variant="label">01 · {t('today.yourShift')}</AppText>
      <ShiftCard />

      <AppText variant="label">02 · {t('today.openShifts')}</AppText>
      <OpenPosts />

      <AppText variant="label">03 · {t('today.prayers')}</AppText>
      <PrayerTimes />

      <AppText variant="label">04 · {t('today.yourPost')}</AppText>
      <AppText variant="small">{t('today.yourPostHelp')}</AppText>
      <Chips>
        {schedule.posts.map((e) => (
          <Chip key={e} label={e} selected={post === e} onPress={() => setPost(post === e ? null : e)} testID={`post-${e}`} />
        ))}
      </Chips>

      <AppText variant="label">05 · {t('today.checklist')}</AppText>
      <View>
        {CHECKS.map((c) => {
          const done = checklistDone.includes(c);
          return (
            <Pressable
              key={c}
              testID={`check-${c}`}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: done }}
              onPress={() => toggleChecklist(c)}
              style={{ minHeight: minTap + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderBottomWidth: 1, borderColor: colors.border }}>
              <Ionicons name={done ? 'checkbox' : 'square-outline'} size={24} color={colors.text} />
              <AppText style={{ flex: 1, color: done ? colors.textSecondary : colors.text }}>{t(`today.check.${c}`)}</AppText>
            </Pressable>
          );
        })}
      </View>
      {allDone ? <Note icon="checkmark-circle-outline" tone="good">{t('today.checklistDone')}</Note> : null}
    </Screen>
  );
}
