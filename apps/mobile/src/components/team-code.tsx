import { Share, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing, type as fontSize } from '@hirasa/shared';
import { useApp } from '@/lib/app-state';
import { AppText, Button, Card } from './ui';

/** Shows the admin's team code with a Share button. */
export function TeamCodeCard() {
  const { t } = useTranslation();
  const { team, usingSample } = useApp();
  if (usingSample) return null;
  if (!team) {
    return (
      <Card>
        <AppText variant="label">{t('setup.teamCodeTitle')}</AppText>
        <AppText variant="small">{t('setup.notShared')}</AppText>
      </Card>
    );
  }
  return (
    <Card>
      <AppText variant="label">{t('setup.teamCodeTitle')}</AppText>
      <View style={{ paddingVertical: spacing.sm }}>
        <AppText testID="team-code" align="center" selectable style={{ fontSize: fontSize.title + 4, letterSpacing: 4, writingDirection: 'ltr' }}>
          {team.code}
        </AppText>
      </View>
      <AppText variant="small">{t('setup.teamCodeHelp')}</AppText>
      <Button kind="quiet" icon="share-outline" label={t('setup.share')} onPress={() => Share.share({ message: t('setup.shareMessage', { code: team.code }) })} />
    </Card>
  );
}
