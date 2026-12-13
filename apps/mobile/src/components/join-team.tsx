import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, MemberNameSchema, spacing, TeamCodeSchema, type Mosque } from '@hirasa/shared';
import { api, type Fail } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { AppText, Button, Card, Field } from './ui';

/**
 * A volunteer types the team code and their first name. Before joining, a popup shows which masjid
 * the code belongs to and which admin invited them, so nobody joins the wrong team by mistake.
 */
export function JoinForm({ onJoined }: { onJoined: () => void }) {
  const { t } = useTranslation();
  const { joinTeam } = useApp();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<{ code: string; name: string; mosque: Mosque } | null>(null);

  const check = async () => {
    const parsed = TeamCodeSchema.safeParse(code);
    const n = MemberNameSchema.safeParse(name);
    setError(parsed.success ? null : t('today.badCode'));
    setNameError(n.success ? null : t('today.badName'));
    if (!parsed.success || !n.success) return;
    setBusy(true);
    const r = await api.joinTeam(parsed.data);
    setBusy(false);
    if (!r.ok) return setError(r.reason === 'denied' ? t('welcome.codeNotFound') : t(`sync.${r.reason satisfies Fail}`));
    setFound({ code: parsed.data, name: n.data, mosque: r.data.mosque });
  };

  const confirm = async () => {
    if (!found) return;
    setBusy(true);
    const r = await joinTeam(found.code, found.name);
    setBusy(false);
    if (r !== 'ok') {
      setFound(null);
      return setError(t(`sync.${r}`));
    }
    setFound(null);
    onJoined();
  };

  return (
    <View style={{ gap: spacing.md }}>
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
      <Button testID="join-button" icon="people-outline" label={busy && !found ? t('welcome.checking') : t('today.join')} onPress={check} />

      <Modal visible={!!found} transparent animationType="fade" onRequestClose={() => setFound(null)}>
        <Pressable accessibilityRole="none" onPress={() => setFound(null)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', padding: spacing.lg }}>
          <Pressable accessibilityRole="none" onPress={() => {}}>
            <Card tone="surface" style={{ borderColor: colors.border, borderWidth: 1, gap: spacing.md }}>
              <AppText variant="label">{t('welcome.confirmTitle')}</AppText>
              <AppText variant="title" testID="join-confirm-masjid">{found?.mosque.name}</AppText>
              {found?.mosque.address ? <AppText variant="small">{found.mosque.address}</AppText> : null}
              <AppText testID="join-confirm-admin">
                {found?.mosque.adminName ? t('welcome.invitedBy', { name: found.mosque.adminName }) : t('welcome.invitedByAdmin')}
              </AppText>
              <AppText variant="small">{t('welcome.confirmHelp', { name: found?.name ?? '' })}</AppText>
              <Button testID="join-confirm" icon="checkmark" label={busy ? t('common.saving') : t('welcome.confirm')} onPress={confirm} />
              <Button testID="join-cancel" kind="quiet" label={t('welcome.notMine')} onPress={() => setFound(null)} />
            </Card>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
