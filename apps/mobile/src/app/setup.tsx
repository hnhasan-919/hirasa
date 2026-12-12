import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MosqueInputSchema, spacing } from '@hirasa/shared';
import { SyncNote } from '@/components/sync-note';
import { TeamCodeCard } from '@/components/team-code';
import { AppText, Button, Chip, Chips, Field, Note, Row, Screen } from '@/components/ui';
import { useApp, type SyncState } from '@/lib/app-state';

/** Admin onboarding: the masjid's real details, used in the 911 call script and for prayer times. */
export default function Setup() {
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
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(
    start?.latitude != null && start?.longitude != null ? { latitude: start.latitude, longitude: start.longitude } : null,
  );
  const [locNote, setLocNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<SyncState | null>(null);

  const addEntrance = () => {
    const e = newEntrance.trim();
    if (e && !entrances.includes(e)) setEntrances([...entrances, e]);
    setNewEntrance('');
  };

  const useLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return setLocNote(t('setup.locationDenied'));
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      // About 10 metres of precision is plenty for prayer times.
      setCoords({ latitude: Math.round(pos.coords.latitude * 1e4) / 1e4, longitude: Math.round(pos.coords.longitude * 1e4) / 1e4 });
      setLocNote(t('setup.locationSet'));
    } catch {
      setLocNote(t('setup.locationDenied'));
    }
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
      ...(coords ?? {}),
    });
    if (!parsed.success) return setError(t('setup.missing'));
    setError(null);
    setEntrances(allEntrances);
    setNewEntrance('');
    setSaving(true);
    const r = await app.saveSetup(parsed.data);
    setSaving(false);
    setResult(r.shared === 'yes' ? 'synced' : r.shared);
  };

  return (
    <Screen>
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

      <View style={{ gap: spacing.sm }}>
        <AppText variant="label">{t('setup.location')}</AppText>
        <AppText variant="small">{t('setup.locationHelp')}</AppText>
        <Button kind="quiet" icon="location-outline" label={t('setup.useLocation')} onPress={useLocation} />
        {locNote ? <Note icon={coords ? 'checkmark-circle-outline' : 'information-circle-outline'} tone={coords ? 'good' : 'muted'}>{locNote}</Note> : null}
      </View>

      {error ? <Note icon="alert-circle-outline" tone="warn">{error}</Note> : null}
      <Button testID="setup-save" icon="checkmark" label={saving ? t('common.saving') : t('common.save')} onPress={save} />

      {result ? (
        <View style={{ gap: spacing.md }}>
          <Note icon="checkmark-circle-outline" tone="good">{t('setup.saved')}</Note>
          <SyncNote state={result} />
          <TeamCodeCard />
          <Button kind="quiet" label={t('common.done')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
      ) : null}
    </Screen>
  );
}
