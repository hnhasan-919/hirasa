import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScheduleList } from '@/components/schedule-list';
import { Button, Row, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';

/** Admin: the week's services and how many posts are filled. */
export default function Schedule() {
  const { t } = useTranslation();
  const { refreshTeam } = useApp();
  return (
    <Screen>
      <Row style={{ flexWrap: 'wrap' }}>
        <Button testID="schedule-settings" kind="quiet" icon="options-outline" label={t('schedule.settings')} onPress={() => router.push('/schedule-settings')} />
        <Button kind="quiet" icon="refresh-outline" label={t('common.refresh')} onPress={refreshTeam} />
      </Row>
      <ScheduleList />
    </Screen>
  );
}
