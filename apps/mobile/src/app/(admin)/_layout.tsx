import { RoleTabs } from '@/components/role-tabs';

export default function AdminLayout() {
  return (
    <RoleTabs
      tabs={[
        { name: 'home', titleKey: 'tabs.home', icon: 'home-outline' },
        { name: 'schedule', titleKey: 'tabs.schedule', icon: 'calendar-outline' },
        { name: 'people', titleKey: 'tabs.people', icon: 'people-outline' },
        { name: 'incidents', titleKey: 'tabs.incidents', icon: 'document-text-outline' },
        { name: 'more', titleKey: 'tabs.more', icon: 'ellipsis-horizontal-circle-outline' },
      ]}
    />
  );
}
