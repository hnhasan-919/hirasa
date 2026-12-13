import { Redirect } from 'expo-router';
import { useApp } from '@/lib/app-state';

/** Sends each role to its own home tab. */
export default function Index() {
  const { role, welcomed } = useApp();
  // First launch: language, then who you are (volunteers join with their team code there).
  if (!welcomed) return <Redirect href="/welcome" />;
  if (role === 'volunteer') return <Redirect href="/today" />;
  if (role === 'congregant') return <Redirect href="/alerts" />;
  return <Redirect href="/home" />;
}
