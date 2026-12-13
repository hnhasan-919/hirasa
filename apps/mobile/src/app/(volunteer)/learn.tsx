import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, LESSONS, REQUIRED_LESSONS, spacing } from '@hirasa/shared';
import { Tag } from '@/components/schedule-list';
import { AppText, Note, Row, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

/** Short lessons. The required ones must be finished before a first shift. */
export default function Learn() {
  const { t } = useTranslation();
  const { lessonsDone, readyForShifts, rtl } = useApp();
  const done = REQUIRED_LESSONS.filter((id) => lessonsDone.includes(id)).length;
  return (
    <Screen>
      <AppText variant="heading" testID="learn-progress">{t('learn.progress', { done, total: REQUIRED_LESSONS.length })}</AppText>
      {readyForShifts ? <Note icon="checkmark-circle-outline" tone="good">{t('learn.ready')}</Note> : null}
      {LESSONS.map((l, i) => {
        const finished = lessonsDone.includes(l.id);
        return (
          <Pressable
            key={l.id}
            testID={`lesson-${l.id}`}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/lesson', params: { id: l.id } })}
            style={({ pressed }) => ({ borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: spacing.xs, opacity: pressed ? 0.7 : 1, backgroundColor: colors.surface })}>
            <Row style={{ flexWrap: 'wrap' }}>
              <AppText variant="label">{String(i + 1).padStart(2, '0')}</AppText>
              {l.required ? <Tag label={t('learn.required')} /> : null}
              <AppText variant="label">{t('learn.minutes', { count: l.minutes })}</AppText>
            </Row>
            <Row>
              <AppText variant="heading" style={{ flex: 1 }}>{t(`lessons.${l.id}.title`)}</AppText>
              {finished ? <Ionicons name="checkmark-circle" size={24} color={colors.successText} accessibilityLabel={t('learn.done')} /> : <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={20} color={colors.label} />}
            </Row>
            <AppText variant="small">{t(`lessons.${l.id}.summary`)}</AppText>
            <View>
              <AppText variant="label" style={{ color: finished ? colors.successText : colors.text }}>{finished ? `✓ ${t('learn.done')}` : t('learn.start')}</AppText>
            </View>
          </Pressable>
        );
      })}
    </Screen>
  );
}
