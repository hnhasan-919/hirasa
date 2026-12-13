import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  AUTO_KINDS,
  CALC_METHODS,
  colors,
  CustomEventSchema,
  DEFAULT_KIND_RISK,
  KindRiskSchema,
  spacing,
  type CustomEvent,
  type KindRisk,
  type ScheduleSettings,
} from '@hirasa/shared';
import { AppText, Button, Card, Chip, Chips, Field, Note, Row, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Admin: posts, prayer-time method, risk per service, Jumu'ah and Eid times, a note, other events. */
export default function ScheduleSettingsScreen() {
  const { t } = useTranslation();
  const { schedule, saveSchedule, usingSample } = useApp();
  const [draft, setDraft] = useState<ScheduleSettings>(schedule);
  const [newPost, setNewPost] = useState('');
  const [jumuah, setJumuah] = useState(schedule.jumuahTime ?? '');
  const [eid, setEid] = useState(schedule.eidTime);
  const [ev, setEv] = useState({ title: '', date: '', time: '' });
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [result, setResult] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (patch: Partial<ScheduleSettings>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setResult(null);
  };

  const addPost = () => {
    const p = newPost.trim();
    if (!p || draft.posts.includes(p) || draft.posts.length >= 12) return;
    set({ posts: [...draft.posts, p] });
    setNewPost('');
  };

  const addEvent = () => {
    const parsed = CustomEventSchema.safeParse({ ...ev, id: `ev-${Date.now().toString(36)}`, risk: 'medium' });
    if (!parsed.success) return setErrors((e) => ({ ...e, event: t('scheduleSettings.badEvent') }));
    setErrors((e) => ({ ...e, event: null }));
    set({ events: [...draft.events, parsed.data].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)) });
    setEv({ title: '', date: '', time: '' });
  };

  const save = async () => {
    const errs = { jumuah: jumuah && !TIME.test(jumuah) ? t('scheduleSettings.badTime') : null, eid: TIME.test(eid) ? null : t('scheduleSettings.badTime') };
    setErrors((e) => ({ ...e, ...errs }));
    if (errs.jumuah || errs.eid) return;
    setSaving(true);
    const r = await saveSchedule({ ...draft, jumuahTime: jumuah || undefined, eidTime: eid });
    setSaving(false);
    setResult(usingSample ? t('sync.sampleLocal') : r === 'yes' ? t('sync.synced') : t(`sync.${r}`));
  };

  const kindRisk = (k: (typeof AUTO_KINDS)[number]): KindRisk => (draft.kindRisk[k] as KindRisk | undefined) ?? DEFAULT_KIND_RISK[k];

  return (
    <Screen>
      {!usingSample ? (
        <Button kind="quiet" icon="time-outline" label={t('onboarding.prayerTitle')} testID="settings-prayer-times" onPress={() => router.push({ pathname: '/setup', params: { step: 'prayer' } })} />
      ) : null}
      <Card>
        <AppText variant="heading">{t('scheduleSettings.posts')}</AppText>
        <AppText variant="small">{t('scheduleSettings.postsHelp')}</AppText>
        {draft.posts.map((p, i) => (
          <Row key={p} style={{ borderBottomWidth: 1, borderColor: colors.border, paddingVertical: spacing.xs }}>
            <AppText variant="label" style={{ minWidth: 24 }}>{i + 1}</AppText>
            <AppText style={{ flex: 1 }}>{p}</AppText>
            {draft.posts.length > 1 ? <Chip testID={`remove-post-${p}`} label={t('common.remove')} onPress={() => set({ posts: draft.posts.filter((x) => x !== p) })} /> : null}
          </Row>
        ))}
        <Field testID="new-post" label={t('scheduleSettings.addPost')} value={newPost} onChangeText={setNewPost} placeholder={t('scheduleSettings.postPlaceholder')} onSubmitEditing={addPost} />
        <Button kind="quiet" icon="add-outline" label={t('common.add')} onPress={addPost} />
      </Card>

      <Card>
        <AppText variant="heading">{t('scheduleSettings.risks')}</AppText>
        <AppText variant="small">{t('scheduleSettings.risksHelp')}</AppText>
        {AUTO_KINDS.map((k) => (
          <View key={k} style={{ gap: spacing.xs, paddingVertical: spacing.xs }}>
            <AppText>{t(`kinds.${k}`)}</AppText>
            <Chips>
              {KindRiskSchema.options.map((r) => (
                <Chip key={r} testID={`kind-${k}-${r}`} label={t(`risk.${r}`)} selected={kindRisk(k) === r} onPress={() => set({ kindRisk: { ...draft.kindRisk, [k]: r } })} />
              ))}
            </Chips>
          </View>
        ))}
      </Card>

      <Card>
        <Field testID="jumuah-time" label={t('scheduleSettings.jumuahTime')} help={t('scheduleSettings.jumuahHelp')} value={jumuah} onChangeText={setJumuah} placeholder="13:30" keyboardType="numbers-and-punctuation" error={errors.jumuah} style={{ writingDirection: 'ltr' }} />
        <Field testID="eid-time" label={t('scheduleSettings.eidTime')} help={t('scheduleSettings.eidHelp')} value={eid} onChangeText={setEid} placeholder="08:00" keyboardType="numbers-and-punctuation" error={errors.eid} style={{ writingDirection: 'ltr' }} />
      </Card>

      <Card>
        <AppText variant="heading">{t('scheduleSettings.method')}</AppText>
        <AppText variant="small">{t('scheduleSettings.methodHelp')}</AppText>
        <Chips>
          {CALC_METHODS.map((m) => (
            <Chip key={m.id} label={m.name} selected={draft.method === m.id} onPress={() => set({ method: m.id })} />
          ))}
        </Chips>
      </Card>

      <Card>
        <Field
          testID="briefing"
          label={t('scheduleSettings.briefing')}
          help={t('scheduleSettings.briefingHelp')}
          value={draft.briefing}
          onChangeText={(briefing) => set({ briefing })}
          placeholder={t('scheduleSettings.briefingPlaceholder')}
          multiline
          maxLength={500}
        />
      </Card>

      <Card>
        <AppText variant="heading">{t('scheduleSettings.events')}</AppText>
        <AppText variant="small">{t('scheduleSettings.eventsHelp')}</AppText>
        {draft.events.map((e: CustomEvent) => (
          <Row key={e.id} style={{ borderBottomWidth: 1, borderColor: colors.border, paddingVertical: spacing.xs }}>
            <AppText style={{ flex: 1 }}>{e.title} · {e.date} {e.time}</AppText>
            <Chip label={t('common.remove')} onPress={() => set({ events: draft.events.filter((x) => x.id !== e.id) })} />
          </Row>
        ))}
        <Field testID="event-title" label={t('scheduleSettings.eventTitle')} value={ev.title} onChangeText={(title) => setEv({ ...ev, title })} />
        <Field testID="event-date" label={t('scheduleSettings.eventDate')} value={ev.date} onChangeText={(date) => setEv({ ...ev, date })} placeholder="2027-03-05" keyboardType="numbers-and-punctuation" style={{ writingDirection: 'ltr' }} />
        <Field testID="event-time" label={t('scheduleSettings.eventTime')} value={ev.time} onChangeText={(time) => setEv({ ...ev, time })} placeholder="19:30" keyboardType="numbers-and-punctuation" error={errors.event} style={{ writingDirection: 'ltr' }} />
        <Button kind="quiet" icon="add-outline" label={t('scheduleSettings.addEvent')} onPress={addEvent} />
      </Card>

      {result ? <Note icon="information-circle-outline">{result}</Note> : null}
      <Button testID="schedule-save" icon="checkmark-outline" label={saving ? t('common.saving') : t('common.save')} onPress={save} />
    </Screen>
  );
}
