import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, ContactKindSchema, ContactSchema, newId, spacing, type ContactKind } from '@hirasa/shared';
import { AppText, Button, Chip, Chips, Field, Note, Row, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

const PHONE_OK = /^[0-9+()\-\s.]{3,25}$/;

/** Add or edit one contact. Every number is typed by the admin — Hirasa never fills one in. */
export default function EditContact() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const app = useApp();
  const existing = app.contacts.find((c) => c.id === id);
  const [kind, setKind] = useState<ContactKind>(existing?.kind ?? 'police');
  const [name, setName] = useState(existing?.name ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [url, setUrl] = useState(existing?.url ?? '');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const p = phone.trim();
    const u = url.trim();
    const e = email.trim();
    if (!name.trim() || (!p && !u && !e)) return setError(t('contacts.needOne'));
    if (p && !PHONE_OK.test(p)) return setError(t('contacts.badPhone'));
    if (u && !/^https:\/\//.test(u)) return setError(t('contacts.badUrl'));
    const changedNumber = p !== (existing?.phone ?? '');
    const parsed = ContactSchema.safeParse({
      id: existing?.id ?? newId('c'),
      kind,
      name: name.trim(),
      phone: p || undefined,
      url: u || undefined,
      email: e || undefined,
      // Changing the number clears the old "checked" stamp unless it's checked again now.
      verifiedBy: checked ? app.mosque.adminName || t('roles.admin') : changedNumber ? undefined : existing?.verifiedBy,
      verifiedAt: checked ? new Date().toISOString().slice(0, 10) : changedNumber ? undefined : existing?.verifiedAt,
      sample: false,
    });
    if (!parsed.success) return setError(t('contacts.needOne'));
    await app.saveContact(parsed.data);
    router.back();
  };

  return (
    <Screen>
      <Note icon="information-circle-outline">{t('contacts.neverInvent')}</Note>
      <View style={{ gap: spacing.sm }}>
        <AppText variant="label">{t('contacts.kind')}</AppText>
        <Chips>
          {ContactKindSchema.options.map((k) => (
            <Chip key={k} label={t(`next.${k}`)} selected={kind === k} onPress={() => setKind(k)} />
          ))}
        </Chips>
      </View>
      <Field testID="contact-name" label={t('contacts.name')} value={name} onChangeText={setName} placeholder={t('contacts.namePlaceholder')} />
      <Field testID="contact-phone" label={t('contacts.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field label={`${t('contacts.website')} (${t('common.optional')})`} value={url} onChangeText={setUrl} keyboardType="url" autoCapitalize="none" placeholder="https://" />
      <Field label={`${t('contacts.email')} (${t('common.optional')})`} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <View style={{ gap: spacing.xs }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <AppText style={{ flex: 1 }}>{t('contacts.checkedToday')}</AppText>
          <Switch accessibilityLabel={t('contacts.checkedToday')} value={checked} onValueChange={setChecked} trackColor={{ true: colors.primary, false: colors.border }} thumbColor={colors.surface} />
        </Row>
        <AppText variant="small">{t('contacts.checkedHelp')}</AppText>
      </View>
      {error ? <Note icon="alert-circle-outline" tone="warn">{error}</Note> : null}
      <Button testID="contact-save" icon="checkmark" label={t('common.save')} onPress={save} />
      {existing ? (
        <Button
          kind="quiet"
          icon="trash-outline"
          label={t('common.remove')}
          onPress={async () => {
            await app.removeContact(existing.id);
            router.back();
          }}
        />
      ) : null}
    </Screen>
  );
}
