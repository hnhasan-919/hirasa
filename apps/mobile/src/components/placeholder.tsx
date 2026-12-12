import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing } from '@hirasa/shared';
import { AppText, Card, Row, Screen, type IconName } from './ui';

/** Calm placeholder for screens that arrive in later phases. */
export function Placeholder({ screenKey, icon, children }: { screenKey: string; icon: IconName; children?: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <Screen>
      {children}
      <Card>
        <Row style={{ alignItems: 'flex-start', gap: spacing.md }}>
          <Ionicons name={icon} size={24} color={colors.text} />
          <View style={{ flex: 1, gap: spacing.xs }}>
            <AppText>{t(`screens.${screenKey}`)}</AppText>
            <AppText variant="small">{t('common.comingSoon')}</AppText>
          </View>
        </Row>
      </Card>
    </Screen>
  );
}
