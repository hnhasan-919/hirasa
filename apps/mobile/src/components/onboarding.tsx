import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  cleanPhone,
  cleanWebsite,
  ContactSchema,
  localYMD,
  newId,
  normalizeTime,
  PRAYERS,
  spacing,
  type Contact,
  type ContactDetails,
  type Prayer,
  type PrayerTimes,
  type Suggestion,
} from '@hirasa/shared';
import { api, type Fail } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { TeamCodeCard } from './team-code';
import { AppText, Button, Card, Chip, Chips, Field, Note, Row } from './ui';

const host = (u?: string) => {
  try {
    return u ? new URL(u).hostname.replace(/^www\./, '') : '';
  } catch {
    return '';
  }
};

function failText(t: (k: string) => string, r: Fail) {
  return r === 'notSetUp' ? t('onboarding.notSetUp') : r === 'offline' ? t('onboarding.offline') : t(`sync.${r}`);
}

type Times = Record<Prayer | 'jumuah', string>;
const EMPTY_TIMES: Times = { fajr: '', dhuhr: '', asr: '', maghrib: '', isha: '', jumuah: '' };

/** Step 2: prayer times, read from the masjid's website — or, with no website, from this phone's location. */
export function PrayerStep({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const app = useApp();
  const [mode, setMode] = useState<'website' | 'location'>(app.mosque.website || !app.mosque.latitude ? 'website' : 'location');
  const [url, setUrl] = useState(app.mosque.website ?? '');
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [locDenied, setLocDenied] = useState(false);
  const [found, setFound] = useState<{ from: 'website' | 'location' | 'manual'; source?: string; calc: PrayerTimes; coords?: { latitude: number; longitude: number } } | null>(null);
  const [times, setTimes] = useState<Times>(EMPTY_TIMES);
  const [errors, setErrors] = useState<Partial<Record<keyof Times, string>>>({});
  const [saving, setSaving] = useState(false);

  const calculated = async (where: { latitude: number; longitude: number } | { address: string }): Promise<PrayerTimes | Fail> => {
    const r = await api.prayerCalendar(where, app.schedule.method, localYMD(), 1);
    return r.ok && r.data[0] ? r.data[0].timings : r.ok ? 'server' : r.reason;
  };

  const fill = (base: PrayerTimes, over: PrayerTimes = {}, jumuah = '') =>
    setTimes({ ...EMPTY_TIMES, ...Object.fromEntries(PRAYERS.map((p) => [p, over[p] ?? base[p] ?? ''])), jumuah: jumuah || (app.schedule.jumuahTime ?? '') });

  const readWebsite = async () => {
    const clean = cleanWebsite(url);
    if (!clean) return setNote(t('onboarding.badWebsite'));
    if (!app.adminKey) return setNote(t('onboarding.needsServer'));
    setNote(null);
    setBusy(t('onboarding.reading'));
    const r = await api.websiteTimes({ adminKey: app.adminKey }, clean);
    if (!r.ok) {
      setBusy(null);
      return setNote(r.reason === 'invalid' ? t('onboarding.badWebsite') : r.reason === 'server' ? t('onboarding.noTimes') : failText(t, r.reason));
    }
    if (!Object.keys(r.data.times).length) {
      setBusy(null);
      return setNote(t('onboarding.noTimes'));
    }
    // Any prayer the page doesn't list is filled from the calculated times for the masjid's address.
    const calc = await calculated({ address: app.mosque.address });
    setBusy(null);
    setUrl(clean);
    setFound({ from: 'website', source: r.data.source, calc: typeof calc === 'string' ? {} : calc });
    fill(typeof calc === 'string' ? {} : calc, r.data.times, r.data.jumuah);
  };

  const fromWhere = async (where: { latitude: number; longitude: number } | { address: string }, from: 'location' | 'manual' = 'location') => {
    setBusy(t('onboarding.calculating'));
    const calc = await calculated(where);
    setBusy(null);
    // Typing them in works even when the calculation isn't available.
    if (typeof calc === 'string' && from === 'location') return setNote(failText(t, calc));
    setNote(null);
    const base = typeof calc === 'string' ? {} : calc;
    setFound({ from, calc: base, coords: 'latitude' in where ? where : undefined });
    fill(base);
  };

  const useLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') throw new Error('denied');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      // About 10 metres of precision is plenty for prayer times.
      await fromWhere({ latitude: Math.round(pos.coords.latitude * 1e4) / 1e4, longitude: Math.round(pos.coords.longitude * 1e4) / 1e4 });
    } catch {
      setLocDenied(true);
      setNote(t('setup.locationDenied'));
    }
  };

  const confirm = async () => {
    if (!found) return;
    const errs: Partial<Record<keyof Times, string>> = {};
    const clean: Partial<Times> = {};
    for (const k of [...PRAYERS, 'jumuah'] as const) {
      const v = times[k].trim();
      if (!v) {
        if (k !== 'jumuah') errs[k] = t('onboarding.badTime');
        continue;
      }
      const n = normalizeTime(v, k);
      if (n) clean[k] = n;
      else errs[k] = t('onboarding.badTime');
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    const { id: _id, sample: _s, ...input } = app.mosque;
    const site = found.from === 'location' ? null : cleanWebsite(url);
    await app.saveSetup({ ...input, ...(site ? { website: site } : {}), ...(found.coords ?? {}) });
    // Website and typed times are the masjid's own; calculated times are only kept where the admin changed them.
    const iqamah: PrayerTimes = {};
    for (const p of PRAYERS) if (found.from !== 'location' || clean[p] !== found.calc[p]) iqamah[p] = clean[p];
    await app.saveSchedule({ ...app.schedule, iqamah, jumuahTime: clean.jumuah });
    setSaving(false);
    onDone();
  };

  return (
    <View style={{ gap: spacing.md }}>
      <AppText variant="heading">{t('onboarding.prayerTitle')}</AppText>
      {mode === 'website' ? (
        <>
          <AppText variant="muted">{t('onboarding.prayerIntro')}</AppText>
          <Field
            testID="prayer-website"
            label={t('onboarding.website')}
            help={t('onboarding.websiteHelp')}
            value={url}
            onChangeText={setUrl}
            placeholder={t('onboarding.websitePlaceholder')}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            style={{ writingDirection: 'ltr' }}
          />
          <Button testID="prayer-read" icon="globe-outline" label={t('onboarding.readWebsite')} onPress={readWebsite} />
          <Button testID="prayer-manual" kind="quiet" icon="create-outline" label={t('onboarding.manual')} onPress={() => fromWhere({ address: app.mosque.address }, 'manual')} />
          <Button testID="prayer-no-website" kind="quiet" icon="location-outline" label={t('onboarding.noWebsite')} onPress={() => (setMode('location'), setNote(null), setFound(null))} />
        </>
      ) : (
        <>
          <AppText variant="muted">{t('onboarding.locationIntro')}</AppText>
          <Button testID="prayer-location" icon="location-outline" label={t('setup.useLocation')} onPress={useLocation} />
          {locDenied ? <Button testID="prayer-address" kind="quiet" icon="business-outline" label={t('onboarding.useAddress')} onPress={() => fromWhere({ address: app.mosque.address })} /> : null}
          <Button kind="quiet" icon="globe-outline" label={t('onboarding.haveWebsite')} onPress={() => (setMode('website'), setNote(null), setFound(null))} />
        </>
      )}
      {busy ? <Note icon="hourglass-outline">{busy}</Note> : null}
      {note ? <Note icon="information-circle-outline" tone="warn">{note}</Note> : null}

      {found ? (
        <Card>
          <AppText variant="heading">{t('onboarding.checkTimes')}</AppText>
          <AppText variant="small">{found.from === 'website' ? t('onboarding.fromWebsite', { host: host(found.source) }) : found.from === 'manual' ? t('onboarding.manualFrom') : t('onboarding.calculated')}</AppText>
          <AppText variant="small">{t('onboarding.checkTimesHelp')}</AppText>
          {([...PRAYERS, 'jumuah'] as const).map((k) => (
            <Field
              key={k}
              testID={`time-${k}`}
              label={k === 'jumuah' ? t('onboarding.jumuah') : t(`kinds.${k}`)}
              value={times[k]}
              onChangeText={(v) => setTimes((x) => ({ ...x, [k]: v }))}
              placeholder="13:30"
              keyboardType="numbers-and-punctuation"
              error={errors[k]}
              style={{ writingDirection: 'ltr' }}
            />
          ))}
          <Button testID="times-correct" icon="checkmark" label={saving ? t('common.saving') : t('onboarding.timesCorrect')} onPress={confirm} />
        </Card>
      ) : null}
    </View>
  );
}

type Draft = { kind: Contact['kind']; name: string; phone: string; address: string; website: string; email?: string; source?: string };
const PHONE_OK = /^[0-9+()\-\s.]{7,25}$/;

/** Step 3: suggest nearby contacts from the masjid's address, confirm them, fill in their details, confirm again. */
export function ContactsStep({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const app = useApp();
  const [phase, setPhase] = useState<'idle' | 'searching' | 'pick' | 'details' | 'confirm'>('idle');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [choice, setChoice] = useState<Record<number, 'yes' | 'no'>>({});
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<number, string>>({});
  const started = useRef(false);

  const search = async () => {
    if (!app.adminKey) return setNote(t('onboarding.needsServer'));
    setNote(null);
    setPhase('searching');
    const r = await api.suggestContacts({ adminKey: app.adminKey });
    if (!r.ok) {
      setPhase('idle');
      return setNote(failText(t, r.reason));
    }
    setSuggestions(r.data);
    setChoice({});
    setPhase('pick');
    if (!r.data.length) setNote(t('onboarding.noneFound'));
  };

  useEffect(() => {
    // Start searching straight away: the admin just confirmed the masjid's address.
    if (started.current || !app.adminKey) return;
    started.current = true;
    search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app.adminKey]);

  const confirmed = suggestions.filter((_, i) => choice[i] === 'yes');

  const getDetails = async () => {
    if (!app.adminKey || !confirmed.length) return;
    setPhase('details');
    const r = await api.contactDetails({ adminKey: app.adminKey }, confirmed);
    const list: ContactDetails[] = r.ok ? r.data : confirmed;
    if (!r.ok) setNote(failText(t, r.reason));
    setDrafts(list.map((d) => ({ kind: d.kind, name: d.name, phone: d.phone ?? '', address: d.address ?? '', website: d.website ?? '', email: d.email, source: d.source })));
    setPhase('confirm');
  };

  const save = async () => {
    const errs: Record<number, string> = {};
    const today = localYMD();
    const contacts: Contact[] = [];
    drafts.forEach((d, i) => {
      const phone = d.phone.trim();
      const website = d.website.trim();
      if (!d.name.trim()) errs[i] = t('contacts.needOne');
      else if (phone && /^\D*1?\D*9\D*1\D*1\D*$/.test(phone)) errs[i] = t('onboarding.no911');
      else if (phone && (!PHONE_OK.test(phone) || !cleanPhone(phone))) errs[i] = t('contacts.badPhone');
      else if (website && !/^https?:\/\//.test(website)) errs[i] = t('contacts.badUrl');
      else if (!phone && !website && !d.email) errs[i] = t('contacts.needOne');
      if (errs[i]) return;
      const c = ContactSchema.safeParse({
        id: newId('c'),
        kind: d.kind,
        name: d.name.trim(),
        phone: phone || undefined,
        url: website || undefined,
        email: d.email,
        address: d.address.trim() || undefined,
        source: d.source,
        verifiedBy: app.mosque.adminName || t('roles.admin'),
        verifiedAt: today,
        sample: false,
      });
      if (c.success) contacts.push(c.data);
      else errs[i] = t('contacts.needOne');
    });
    setErrors(errs);
    if (Object.keys(errs).length) return;
    await app.addContacts(contacts);
    onDone();
  };

  return (
    <View style={{ gap: spacing.md }}>
      <AppText variant="heading">{t('onboarding.contactsTitle')}</AppText>
      <AppText variant="muted">{t('onboarding.contactsIntro')}</AppText>
      <Note icon="call-outline">{t('onboarding.nonEmergency')}</Note>
      {phase === 'idle' ? <Button testID="contacts-find" icon="search-outline" label={t('onboarding.findContacts')} onPress={search} /> : null}
      {phase === 'searching' ? <Note icon="hourglass-outline">{t('onboarding.searching')}</Note> : null}
      {phase === 'details' ? <Note icon="hourglass-outline">{t('onboarding.gettingDetails')}</Note> : null}
      {note ? <Note icon="information-circle-outline" tone="warn">{note}</Note> : null}

      {phase === 'pick'
        ? suggestions.map((s, i) => (
            <Card key={`${s.kind}-${i}`}>
              <AppText variant="label">{t(`next.${s.kind}`)}</AppText>
              <AppText testID={`suggest-${s.kind}`}>{s.name}</AppText>
              {s.address ? <AppText variant="small">{s.address}</AppText> : null}
              {s.source ? (
                <AppText variant="small" accessibilityRole="link" onPress={() => Linking.openURL(s.source!)}>
                  {t('onboarding.foundOn', { host: host(s.source) })}
                </AppText>
              ) : null}
              <AppText variant="small">{t('onboarding.isThisRight')}</AppText>
              <Chips>
                <Chip testID={`suggest-${s.kind}-yes`} label={t('onboarding.yesRight')} selected={choice[i] === 'yes'} onPress={() => setChoice((c) => ({ ...c, [i]: 'yes' }))} />
                <Chip testID={`suggest-${s.kind}-no`} label={t('onboarding.notRight')} selected={choice[i] === 'no'} onPress={() => setChoice((c) => ({ ...c, [i]: 'no' }))} />
              </Chips>
              {choice[i] === 'no' ? <AppText variant="small">{t('onboarding.rejected')}</AppText> : null}
            </Card>
          ))
        : null}
      {phase === 'pick' && confirmed.length ? <Button testID="contacts-details" icon="call-outline" label={t('onboarding.getDetails')} onPress={getDetails} /> : null}

      {phase === 'confirm' ? (
        <>
          <AppText variant="heading">{t('onboarding.confirmDetails')}</AppText>
          <AppText variant="small">{t('onboarding.confirmDetailsHelp')}</AppText>
          {drafts.map((d, i) => {
            const set = (patch: Partial<Draft>) => setDrafts((all) => all.map((x, j) => (j === i ? { ...x, ...patch } : x)));
            return (
              <Card key={`${d.kind}-${i}`}>
                <AppText variant="label">{t(`next.${d.kind}`)}</AppText>
                <Field testID={`detail-${d.kind}-name`} label={t('contacts.name')} value={d.name} onChangeText={(v) => set({ name: v })} />
                <Field testID={`detail-${d.kind}-phone`} label={t('contacts.phone')} help={d.phone ? undefined : t('onboarding.noPhone')} value={d.phone} onChangeText={(v) => set({ phone: v })} keyboardType="phone-pad" style={{ writingDirection: 'ltr' }} />
                <Field label={t('onboarding.address')} value={d.address} onChangeText={(v) => set({ address: v })} />
                <Field label={`${t('contacts.website')} (${t('common.optional')})`} value={d.website} onChangeText={(v) => set({ website: v })} keyboardType="url" autoCapitalize="none" style={{ writingDirection: 'ltr' }} />
                {d.source ? <AppText variant="small">{t('onboarding.foundOn', { host: host(d.source) })}</AppText> : null}
                {errors[i] ? <Note icon="alert-circle-outline" tone="warn">{errors[i]}</Note> : null}
              </Card>
            );
          })}
          <Button testID="contacts-save" icon="checkmark" label={t('onboarding.allCorrect')} onPress={save} />
        </>
      ) : null}

      <Row style={{ flexWrap: 'wrap' }}>
        <Button kind="quiet" icon="add" label={t('onboarding.addByHand')} onPress={() => router.push('/contact')} />
      </Row>
      {phase !== 'confirm' ? <Button testID="contacts-skip" kind="quiet" label={t('onboarding.skip')} onPress={onDone} /> : null}
    </View>
  );
}

/** Step 4: send the invite (download link + team code), then go to the app. */
export function InviteStep({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: spacing.md }}>
      <AppText variant="heading">{t('onboarding.inviteTitle')}</AppText>
      <AppText variant="muted">{t('onboarding.inviteIntro')}</AppText>
      <TeamCodeCard />
      <Button testID="invite-done" icon="checkmark-done-outline" label={t('onboarding.sentAll')} onPress={onDone} />
      <Button testID="invite-later" kind="quiet" label={t('onboarding.later')} onPress={onDone} />
    </View>
  );
}
