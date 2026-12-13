import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, minTap, spacing } from '@hirasa/shared';
import { AppText, Button, Card, Note, Row, Screen, type IconName } from '@/components/ui';
import { useApp } from '@/lib/app-state';

function LinkRow({ icon, label, href, testID }: { icon: IconName; label: string; href: Href; testID?: string }) {
  const { rtl } = useApp();
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={() => router.push(href)} style={{ minHeight: minTap + 8, justifyContent: 'center', borderBottomWidth: 1, borderColor: colors.border }}>
      <Row style={{ gap: spacing.md }}>
        <Ionicons name={icon} size={22} color={colors.text} />
        <AppText style={{ flex: 1 }}>{label}</AppText>
        <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.label} />
      </Row>
    </Pressable>
  );
}

/** Two steps on screen (not a system pop-up) so it reads the same on every phone and in every language. */
function DeleteMasjid({ onDeleted }: { onDeleted: () => void }) {
  const { t } = useTranslation();
  const { deleteMasjid } = useApp();
  const [step, setStep] = useState<'idle' | 'confirm' | 'deleting' | 'failed'>('idle');
  if (step === 'idle' || step === 'failed') {
    return (
      <>
        {step === 'failed' ? <Note icon="alert-circle-outline" tone="warn">{t('more.deleteFailed')}</Note> : null}
        <Button testID="more-delete" kind="quiet" icon="trash-outline" label={t('more.delete')} onPress={() => setStep('confirm')} />
      </>
    );
  }
  return (
    <Card>
      <AppText variant="heading">{t('more.deleteTitle')}</AppText>
      <AppText>{t('more.deleteBody')}</AppText>
      <Button
        testID="more-delete-confirm"
        kind="help"
        icon="trash-outline"
        label={step === 'deleting' ? t('more.deleting') : t('more.deleteConfirm')}
        onPress={async () => {
          if (step === 'deleting') return;
          setStep('deleting');
          if ((await deleteMasjid()) === 'ok') onDeleted();
          else setStep('failed');
        }}
      />
      <Button testID="more-delete-cancel" kind="quiet" label={t('common.cancel')} onPress={() => setStep('idle')} />
    </Card>
  );
}

export default function More() {
  const { t } = useTranslation();
  const { usingSample } = useApp();
  const [deleted, setDeleted] = useState(false);
  return (
    <Screen>
      <LinkRow testID="more-details" icon="business-outline" label={t('more.details')} href="/setup" />
      <LinkRow testID="more-contacts" icon="call-outline" label={t('more.contacts')} href="/manage-contacts" />
      <LinkRow testID="more-readiness" icon="speedometer-outline" label={t('more.readiness')} href="/readiness" />
      <LinkRow testID="more-assessment" icon="clipboard-outline" label={t('more.assessment')} href="/assessment" />
      <LinkRow testID="more-grant" icon="document-text-outline" label={t('more.grant')} href="/grant" />
      <LinkRow testID="more-teach" icon="easel-outline" label={t('more.teach')} href="/teach" />
      {deleted ? <Note icon="checkmark-circle-outline" tone="good">{t('more.deleted')}</Note> : null}
      {usingSample ? null : <DeleteMasjid onDeleted={() => setDeleted(true)} />}
    </Screen>
  );
}
