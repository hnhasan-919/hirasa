import { RoleTabs } from '@/components/role-tabs';

export default function CongregantLayout() {
  return (
    <RoleTabs
      tabs={[
        { name: 'alerts', titleKey: 'tabs.alerts', icon: 'notifications-outline' },
        { name: 'safe', titleKey: 'tabs.safe', icon: 'heart-outline' },
      ]}
    />
  );
}
