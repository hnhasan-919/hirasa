import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { certStatus, colors, localYMD, REQUIRED_LESSONS, spacing, type Member } from '@hirasa/shared';
import { Tag } from '@/components/schedule-list';
import { TeamCodeCard } from '@/components/team-code';
import { AppText, Button, Card, Note, Row, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

function MemberRow({ m }: { m: Member }) {
  const { t } = useTranslation();
  const { rtl } = useApp();
  const done = REQUIRED_LESSONS.filter((id) => m.lessons.includes(id)).length;
  const ready = done === REQUIRED_LESSONS.length;
  const today = localYMD();
  return (
    <Pressable
      testID={`member-${m.id}`}
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/member', params: { id: m.id } })}
      style={({ pressed }) => ({ paddingVertical: spacing.sm, borderBottomWidth: 1, borderColor: colors.border, gap: spacing.xs, opacity: pressed ? 0.7 : 1 })}>
      <Row>
        <AppText style={{ flex: 1 }}>{m.name}</AppText>
        <AppText variant="label">{t(`people.roles.${m.role}`)}</AppText>
        <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.label} />
      </Row>
      <Row style={{ flexWrap: 'wrap' }}>
        <Tag label={ready ? `✓ ${t('people.ready')}` : t('people.lessons', { done, total: REQUIRED_LESSONS.length })} />
        {m.certs.map((c) => {
          const st = certStatus(c, today);
          return <Tag key={c.kind} label={`${st === 'valid' ? '✓' : '!'} ${t(`people.certNames.${c.kind}`)}`} strong={st !== 'valid'} />;
        })}
      </Row>
    </Pressable>
  );
}

/** Admin: invite volunteers, and see who is trained and certified. Only admins see this list. */
export default function People() {
  const { t } = useTranslation();
  const { usingSample, members, refreshTeam } = useApp();
  useEffect(() => {
    refreshTeam();
  }, [refreshTeam]);
  return (
    <Screen>
      <AppText variant="heading">{t('people.invite')}</AppText>
      {usingSample ? (
        <Card>
          <AppText variant="small">{t('setup.usingSampleHelp')}</AppText>
          <Button icon="business-outline" label={t('setup.start')} onPress={() => router.push('/setup')} />
        </Card>
      ) : (
        <TeamCodeCard />
      )}
      <Row>
        <AppText variant="heading" style={{ flex: 1 }}>{t('people.team')}</AppText>
        <AppText variant="label">{t('people.count', { count: members.length })}</AppText>
      </Row>
      {usingSample ? <Note icon="information-circle-outline">{t('people.sampleNote')}</Note> : null}
      {members.length === 0 ? <AppText variant="small">{t('people.none')}</AppText> : null}
      {members.map((m) => (
        <MemberRow key={m.id} m={m} />
      ))}
      {!usingSample ? <Button kind="quiet" icon="refresh-outline" label={t('common.refresh')} onPress={refreshTeam} /> : null}
    </Screen>
  );
}
