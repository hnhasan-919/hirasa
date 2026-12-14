import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AdminEmailSchema, colors, LANGUAGES, MosqueInputSchema, spacing } from '@hirasa/shared';
import { ContactsStep, InviteStep, PrayerStep } from '@/components/onboarding';
import { SyncNote } from '@/components/sync-note';
import { TeamCodeCard } from '@/components/team-code';
import { AppText, Button, Chip, Chips, Field, Note, Row, Screen } from '@/components/ui';
import { useApp, type SyncState } from '@/lib/app-state';

const STEPS = ['details', 'prayer', 'contacts', 'invite'] as const;
type Step = (typeof STEPS)[number];

/**
 * Admin onboarding, in four steps: masjid details, prayer times, emergency contacts, invite volunteers.
 * Opened with ?step=… (from Settings) it shows just that one step and goes back when done.
 */
export default function Setup() {
  const { t } = useTranslation();
  const app = useApp();
  const params = useLocalSearchParams<{ step?: string }>();
  const single = STEPS.includes(params.step as Step) ? (params.step as Step) : null;
  // First-time setup walks through every step; editing an existing masjid just saves the details.
  const [firstTime] = useState(app.usingSample);
  const [step, setStep] = useState<Step>(single ?? 'details');
  const finish = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const next = () => {
    if (single) return finish();
    const i = STEPS.indexOf(step);
    if (i === STEPS.length - 1) return router.replace('/home');
    setStep(STEPS[i + 1]);
  };

  return (
    <Screen>
      {firstTime && !single ? (
        <View style={{ gap: spacing.xs }}>
          <AppText variant="label" testID="setup-step">{t('onboarding.step', { n: STEPS.indexOf(step) + 1 })}</AppText>
          <Row style={{ gap: spacing.xs }}>
            {STEPS.map((s, i) => (
              <View key={s} style={{ flex: 1, height: 3, backgroundColor: i <= STEPS.indexOf(step) ? colors.text : colors.border }} />
            ))}
          </Row>
        </View>
      ) : null}
      {step === 'details' ? <DetailsStep onboarding={firstTime && !single} onNext={next} onDone={finish} /> : null}
      {step === 'prayer' ? <PrayerStep onDone={next} /> : null}
      {step === 'contacts' ? <ContactsStep onDone={next} /> : null}
      {step === 'invite' ? <InviteStep onDone={next} /> : null}
    </Screen>
  );
}

/** Step 1: the masjid's details, used in the 911 call script. */
function DetailsStep({ onboarding, onNext, onDone }: { onboarding: boolean; onNext: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const app = useApp();
  // Start empty when the sample masjid is showing — never pre-fill a real form with fictional data.
  const start = app.usingSample ? null : app.mosque;
  const [name, setName] = useState(start?.name ?? '');
  const [address, setAddress] = useState(start?.address ?? '');
  const [crossStreet, setCrossStreet] = useState(start?.crossStreet ?? '');
  const [entrances, setEntrances] = useState<string[]>(start?.entrances ?? []);
  const [newEntrance, setNewEntrance] = useState('');
  const [headcount, setHeadcount] = useState(String(start?.typicalHeadcount ?? ''));
  const [adminName, setAdminName] = useState(start?.adminName ?? '');
  const [adminEmail, setAdminEmail] = useState(app.adminEmail ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<SyncState | null>(null);

  const addEntrance = () => {
    const e = newEntrance.trim();
    if (e && !entrances.includes(e)) setEntrances([...entrances, e]);
    setNewEntrance('');
  };

  const save = async () => {
    const pending = newEntrance.trim();
    const allEntrances = pending && !entrances.includes(pending) ? [...entrances, pending] : entrances;
    const parsed = MosqueInputSchema.safeParse({
      name,
      address,
      crossStreet: crossStreet.trim() || undefined,
      entrances: allEntrances,
      typicalHeadcount: Number.parseInt(headcount, 10) || 0,
      adminName: adminName.trim() || undefined,
      // Kept from the prayer-times step.
      website: start?.website,
      latitude: start?.latitude,
      longitude: start?.longitude,
    });
    if (!parsed.success) return setError(t('setup.missing'));
    const email = AdminEmailSchema.safeParse(adminEmail);
    if (!email.success) return setError(t('setup.badEmail'));
    setError(null);
    setAdminEmail(email.data);
    setEntrances(allEntrances);
    setNewEntrance('');
    setSaving(true);
    const r = await app.saveSetup(parsed.data, email.data);
    setSaving(false);
    setResult(r.shared === 'yes' ? 'synced' : r.shared);
  };

  return (
    <View style={{ gap: spacing.md }}>
      {onboarding ? (
        <View style={{ gap: spacing.sm }}>
          <AppText variant="label">{t('welcome.appLanguage')}</AppText>
          <Chips>
            {LANGUAGES.filter((l) => l.status !== 'missing').map((l) => (
              <Chip key={l.code} testID={`setup-lang-${l.code}`} label={l.nativeName} selected={app.language === l.code} onPress={() => app.setLanguage(l.code)} />
            ))}
          </Chips>
          <AppText variant="small">{t('welcome.languageHelp')}</AppText>
        </View>
      ) : null}
      <AppText variant="muted">{t('setup.intro')}</AppText>
      <Field testID="setup-name" label={t('setup.name')} value={name} onChangeText={setName} placeholder={t('setup.namePlaceholder')} />
      <Field testID="setup-address" label={t('setup.address')} help={t('setup.addressHelp')} value={address} onChangeText={setAddress} autoComplete="street-address" />
      <Field label={`${t('setup.crossStreet')} (${t('common.optional')})`} value={crossStreet} onChangeText={setCrossStreet} placeholder={t('setup.crossStreetPlaceholder')} />

      <View style={{ gap: spacing.sm }}>
        <AppText variant="label">{t('setup.entrances')}</AppText>
        <AppText variant="small">{t('setup.entrancesHelp')}</AppText>
        <Chips>
          {entrances.map((e) => (
            <Chip key={e} label={`${e}  ✕`} onPress={() => setEntrances(entrances.filter((x) => x !== e))} />
          ))}
        </Chips>
        <Row>
          <View style={{ flex: 1 }}>
            <Field testID="setup-entrance" label={t('setup.addEntrance')} value={newEntrance} onChangeText={setNewEntrance} placeholder={t('setup.entrancePlaceholder')} onSubmitEditing={addEntrance} returnKeyType="done" />
          </View>
        </Row>
        <Button kind="quiet" icon="add" label={t('common.add')} onPress={addEntrance} testID="setup-add-entrance" />
      </View>

      <Field label={t('setup.headcount')} value={headcount} onChangeText={(v) => setHeadcount(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" />
      <Field label={`${t('setup.adminName')} (${t('common.optional')})`} help={t('setup.adminNameHelp')} value={adminName} onChangeText={setAdminName} autoComplete="name" />
      <Field
        testID="setup-email"
        label={t('setup.adminEmail')}
        help={t('setup.adminEmailHelp')}
        value={adminEmail}
        onChangeText={setAdminEmail}
        autoComplete="email"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="name@example.org"
      />


      {error ? <Note icon="alert-circle-outline" tone="warn">{error}</Note> : null}
      <Button testID="setup-save" icon="checkmark" label={saving ? t('common.saving') : t('common.save')} onPress={save} />

      {result ? (
        <View style={{ gap: spacing.md }}>
          <Note icon="checkmark-circle-outline" tone="good">{t('setup.saved')}</Note>
          <SyncNote state={result} />
          {onboarding ? (
            <Button testID="setup-next" icon="arrow-forward" label={t('onboarding.nextPrayer')} onPress={onNext} />
          ) : (
            <>
              <TeamCodeCard />
              <Button kind="quiet" label={t('common.done')} onPress={onDone} />
            </>
          )}
        </View>
      ) : null}
    </View>
  );
}
