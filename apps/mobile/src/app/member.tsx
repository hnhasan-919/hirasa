import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CERT_KINDS, certStatus, LESSONS, localYMD, MemberRoleSchema, spacing, type Cert, type CertKind } from '@hirasa/shared';
import { AppText, Button, Card, Chip, Chips, Field, Note, Row, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Admin: one volunteer's role, lessons and certifications. */
export default function MemberScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { members, updateMember, removeMember, usingSample } = useApp();
  const m = members.find((x) => x.id === id);
  const [dates, setDates] = useState<Record<CertKind, string>>(() =>
    Object.fromEntries(CERT_KINDS.map((k) => [k, m?.certs.find((c) => c.kind === k)?.expires ?? ''])) as Record<CertKind, string>,
  );
  const [errors, setErrors] = useState<Partial<Record<CertKind, string>>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  if (!m) return null;
  const today = localYMD();

  const result = (r: string) => setMsg(r === 'ok' ? (usingSample ? t('sync.sampleLocal') : t('sync.synced')) : t(`sync.${r}`));

  const saveCerts = async () => {
    const errs: Partial<Record<CertKind, string>> = {};
    const certs: Cert[] = [];
    for (const k of CERT_KINDS) {
      const v = dates[k].trim();
      if (!v) continue;
      if (!DATE.test(v) || Number.isNaN(Date.parse(v))) errs[k] = t('people.badDate');
      else certs.push({ kind: k, expires: v });
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    result(await updateMember(m.id, { certs }));
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: m.name }} />
      <AppText variant="title">{m.name}</AppText>
      {msg ? <Note icon="information-circle-outline">{msg}</Note> : null}

      <Card>
        <AppText variant="label">{t('people.role')}</AppText>
        <Chips>
          {MemberRoleSchema.options.map((r) => (
            <Chip key={r} testID={`role-${r}`} label={t(`people.roles.${r}`)} selected={m.role === r} onPress={async () => result(await updateMember(m.id, { role: r }))} />
          ))}
        </Chips>
      </Card>

      <Card>
        <AppText variant="label">{t('tabs.learn')}</AppText>
        {LESSONS.map((l) => (
          <Row key={l.id}>
            <AppText style={{ flex: 1 }}>{t(`lessons.${l.id}.title`)}</AppText>
            <AppText variant="label">{m.lessons.includes(l.id) ? `✓ ${t('learn.done')}` : '—'}</AppText>
          </Row>
        ))}
      </Card>

      <Card>
        <AppText variant="heading">{t('people.certs')}</AppText>
        <AppText variant="small">{t('people.certsHelp')}</AppText>
        {CERT_KINDS.map((k) => {
          const saved = m.certs.find((c) => c.kind === k);
          const st = saved ? certStatus(saved, today) : null;
          return (
            <View key={k} style={{ gap: spacing.xs }}>
              <Field
                testID={`cert-${k}`}
                label={t(`people.certNames.${k}`)}
                help={saved ? t(st === 'expired' ? 'people.expired' : st === 'expiring' ? 'people.expiring' : 'people.expires', { date: saved.expires }) : undefined}
                value={dates[k]}
                onChangeText={(v) => setDates((d) => ({ ...d, [k]: v }))}
                placeholder={t('people.datePlaceholder')}
                keyboardType="numbers-and-punctuation"
                error={errors[k]}
                style={{ writingDirection: 'ltr' }}
              />
            </View>
          );
        })}
        <Button testID="certs-save" icon="checkmark-outline" label={t('common.save')} onPress={saveCerts} />
      </Card>

      {confirm ? (
        <Card>
          <AppText>{t('people.removeConfirm', { name: m.name })}</AppText>
          <Button
            testID="member-remove-confirm"
            kind="help"
            icon="person-remove-outline"
            label={t('people.removeYes')}
            onPress={async () => {
              const r = await removeMember(m.id);
              if (r === 'ok') router.back();
              else result(r);
            }}
          />
          <Button kind="quiet" label={t('common.cancel')} onPress={() => setConfirm(false)} />
        </Card>
      ) : (
        <Button testID="member-remove" kind="quiet" icon="person-remove-outline" label={t('people.remove')} onPress={() => setConfirm(true)} />
      )}
    </Screen>
  );
}
