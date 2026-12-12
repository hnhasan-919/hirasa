import { router } from 'expo-router';
import { Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, LANGUAGES, spacing, type Role } from '@hirasa/shared';
import { AppText, Card, ChoiceCard, Row, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

const ROLES: Array<{ role: Role; icon: 'person-circle-outline' | 'shield-checkmark-outline' | 'people-outline' }> = [
  { role: 'admin', icon: 'person-circle-outline' },
  { role: 'volunteer', icon: 'shield-checkmark-outline' },
  { role: 'congregant', icon: 'people-outline' },
];

export default function Settings() {
  const { t } = useTranslation();
  const app = useApp();

  return (
    <Screen>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <AppText variant="heading" style={{ flex: 1 }}>{t('settings.practice')}</AppText>
          <Switch
            testID="practice-toggle"
            accessibilityLabel={t('settings.practice')}
            value={app.practice}
            onValueChange={app.setPractice}
            trackColor={{ true: colors.primary, false: colors.border }}
            thumbColor={colors.surface}
          />
        </Row>
        <AppText variant="small">{t('settings.practiceHelp')}</AppText>
      </Card>

      <AppText variant="heading">{t('settings.role')}</AppText>
      <AppText variant="small">{t('settings.roleHelp')}</AppText>
      {ROLES.map(({ role, icon }) => (
        <View key={role} style={{ gap: spacing.xs }}>
          <ChoiceCard
            testID={`role-${role}`}
            label={`${t(`roles.${role}`)} — ${t(`roles.${role}Help`)}`}
            icon={icon}
            selected={app.role === role}
            onPress={() => {
              app.setRole(role);
              router.dismissAll();
              router.replace('/');
            }}
          />
        </View>
      ))}

      <AppText variant="heading">{t('settings.language')}</AppText>
      <AppText variant="small">{t('settings.translationReview')}</AppText>
      {LANGUAGES.map((l) => (
        <ChoiceCard
          key={l.code}
          testID={`lang-${l.code}`}
          label={l.status === 'missing' ? t('settings.englishForNow', { name: l.nativeName }) : l.nativeName}
          icon={app.language === l.code ? 'radio-button-on' : 'radio-button-off'}
          selected={app.language === l.code}
          onPress={() => app.setLanguage(l.code)}
        />
      ))}
    </Screen>
  );
}
