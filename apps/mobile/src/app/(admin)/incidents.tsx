import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, hasWriteUp, spacing } from '@hirasa/shared';
import { SyncNote } from '@/components/sync-note';
import { AppText, Button, Card, Chip, Chips, Note, Row, Screen } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { incidentTitle } from '@/lib/incident-pdf';
import type { LocalIncident } from '@/lib/sync';

function Tag({ label, icon }: { label: string; icon?: string }) {
  return (
    <View style={{ borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.sm, paddingVertical: 2 }}>
      <AppText variant="label">{icon ? `${icon} ` : ''}{label}</AppText>
    </View>
  );
}

function IncidentCard({ i }: { i: LocalIncident }) {
  const { t, i18n } = useTranslation();
  const { setIncidentStatus } = useApp();
  const title = incidentTitle(i, t);
  return (
    <Card>
      <Row style={{ flexWrap: 'wrap' }}>
        <Tag label={i.source === 'report' ? t('incidents.fromReport') : t('incidents.fromHelp')} />
        {i.practice ? <Tag label={t('incidents.practice')} /> : null}
        {!i.practice && !i.synced ? <Tag label={t('incidents.notSent')} /> : null}
        {i.status === 'resolved' ? <Tag label={`✓ ${t('incidents.resolved')}`} /> : null}
        <Tag label={hasWriteUp(i.writeUp) ? t('incident.writtenUp') : t('incident.needsWriteUp')} />
      </Row>
      <AppText variant="heading">{title}</AppText>
      <AppText variant="small">
        {new Date(i.createdAt).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })}
        {i.entrance ? ` · ${t('incidents.at', { place: i.entrance })}` : ''}
      </AppText>
      {i.description ? <AppText>{i.description}</AppText> : null}
      <Button
        testID={`incident-open-${i.id}`}
        icon="document-text-outline"
        label={t('incident.openRecord')}
        onPress={() => router.push({ pathname: '/incident', params: { id: i.id } })}
      />
      <Button
        kind="quiet"
        icon={i.status === 'open' ? 'checkmark-done-outline' : 'refresh-outline'}
        label={i.status === 'open' ? t('incidents.resolve') : t('incidents.reopen')}
        onPress={() => setIncidentStatus(i.id, i.status === 'open' ? 'resolved' : 'open')}
      />
    </Card>
  );
}

/** The admin's log: every Help now record and volunteer report, from this phone and the team. */
export default function Incidents() {
  const { t } = useTranslation();
  const { incidents, refreshIncidents, isTeamAdmin } = useApp();
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const shown = filter === 'open' ? incidents.filter((i) => i.status === 'open') : incidents;
  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Chips>
          <Chip label={t('incidents.open')} selected={filter === 'open'} onPress={() => setFilter('open')} testID="filter-open" />
          <Chip label={t('incidents.all')} selected={filter === 'all'} onPress={() => setFilter('all')} testID="filter-all" />
        </Chips>
      </Row>
      <SyncNote />
      {isTeamAdmin ? <Button kind="quiet" icon="refresh-outline" label={t('common.refresh')} onPress={refreshIncidents} /> : null}
      {shown.length === 0 ? <Note icon="leaf-outline">{t('incidents.empty')}</Note> : shown.map((i) => <IncidentCard key={i.id} i={i} />)}
    </Screen>
  );
}
