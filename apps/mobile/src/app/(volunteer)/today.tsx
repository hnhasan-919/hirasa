import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, minTap, spacing, TeamCodeSchema } from '@hirasa/shared';
import { AppText, Button, Card, Chip, Chips, Field, Note, Row, Rule, Screen } from '@/components/ui';
import { api, type Fail } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { nextPrayer, PRAYERS } from '@/lib/prayer';
import { loadJSON, saveJSON } from '@/lib/storage';

const CHECKS = ['doors', 'kit', 'phone', 'help'] as const;
const PRAYER_CACHE = 'hirasa.prayer.v1';
type Cached = { date: string; lat: number | null; lng: number | null; timings: Record<string, string> | null };

function JoinTeam() {
  const { t } = useTranslation();
  const { joinTeam } = useApp();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const join = async () => {
    const parsed = TeamCodeSchema.safeParse(code);
    if (!parsed.success) return setError(t('today.badCode'));
    setBusy(true);
    const r = await joinTeam(parsed.data);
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

/** Volunteer home: join the team, see prayer times, choose a post, run the checklist. */
export default function Today() {
  const { t, i18n } = useTranslation();
  const { mosque, usingSample, team, post, setPost, checklistDone, toggleChecklist } = useApp();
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

      <AppText variant="label">01 · {t('today.prayers')}</AppText>
      <PrayerTimes />

      <AppText variant="label">02 · {t('today.yourPost')}</AppText>
      <AppText variant="small">{t('today.yourPostHelp')}</AppText>
      <Chips>
        {mosque.entrances.map((e) => (
          <Chip key={e} label={e} selected={post === e} onPress={() => setPost(post === e ? null : e)} testID={`post-${e}`} />
        ))}
      </Chips>

      <AppText variant="label">03 · {t('today.checklist')}</AppText>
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
