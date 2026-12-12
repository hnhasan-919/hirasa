import { RoleTabs } from '@/components/role-tabs';

export default function VolunteerLayout() {
  return (
    <RoleTabs
      tabs={[
        { name: 'today', titleKey: 'tabs.today', icon: 'sunny-outline' },
        { name: 'report', titleKey: 'tabs.report', icon: 'chatbubble-ellipses-outline' },
        { name: 'learn', titleKey: 'tabs.learn', icon: 'book-outline' },
        { name: 'contacts', titleKey: 'tabs.contacts', icon: 'call-outline' },
      ]}
    />
  );
}
