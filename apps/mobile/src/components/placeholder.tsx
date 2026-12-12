import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '@hirasa/shared';
import { AppText, Card, Screen, type IconName } from './ui';

/** Calm placeholder for screens that arrive in later phases. */
export function Placeholder({ screenKey, icon, children }: { screenKey: string; icon: IconName; children?: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <Screen>
      {children}
      <Card>
        <View style={{ alignItems: 'flex-start' }}>
          <Ionicons name={icon} size={32} color={colors.primary} />
        </View>
        <AppText>{t(`screens.${screenKey}`)}</AppText>
        <AppText variant="small">{t('common.comingSoon')}</AppText>
      </Card>
    </Screen>
  );
}
