import type { TFunction } from 'i18next';
import { Share, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing, type as fontSize } from '@hirasa/shared';
import { API_URL } from '@/lib/api';
import { useApp } from '@/lib/app-state';
import { AppText, Button, Card } from './ui';

/** Where volunteers download the app: a page on the Hirasa site with the store buttons. */
export const DOWNLOAD_URL = `${API_URL}/download`;

/** The invite an admin sends: a download link and the team code. */
export function inviteMessage(t: TFunction, code: string): string {
  return t('setup.shareMessage', { code, link: DOWNLOAD_URL });
}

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
        {/* The code is bigger than body text, so it needs its own line height or its top gets cut off. It shrinks to fit narrow phones. */}
        <AppText
          testID="team-code"
          align="center"
          selectable
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={{ fontSize: fontSize.title + 4, lineHeight: Math.round((fontSize.title + 4) * 1.35), letterSpacing: 4, writingDirection: 'ltr' }}>
          {team.code}
        </AppText>
      </View>
      <AppText variant="small">{t('setup.teamCodeHelp')}</AppText>
      <AppText variant="small">{t('setup.shareHelp')}</AppText>
      <Button testID="share-invite" kind="quiet" icon="share-outline" label={t('setup.share')} onPress={() => Share.share({ message: inviteMessage(t, team.code) })} />
    </Card>
  );
}
