import { Platform } from 'react-native';

/** A reminder 2 hours before each of my shifts. Local notifications only: nothing leaves the phone. */
export type Reminder = { key: string; at: Date; title: string; body: string };

const TWO_HOURS = 2 * 60 * 60 * 1000;

/** When to remind for a shift starting at `start`, or null if that time has already passed. */
export function reminderTime(start: Date, now = new Date()): Date | null {
  const at = new Date(start.getTime() - TWO_HOURS);
  return at.getTime() > now.getTime() ? at : null;
}

async function notifications() {
  if (Platform.OS === 'web') return null;
  try {
    return await import('expo-notifications');
  } catch {
    return null;
  }
}

/** Asks once, when a volunteer takes their first shift. Returns whether reminders can be shown. */
export async function askForReminders(): Promise<boolean> {
  const N = await notifications();
  if (!N) return false;
  try {
    const current = await N.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await N.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Replaces all Hirasa reminders with these. Quietly does nothing without permission. */
export async function setReminders(list: Reminder[]): Promise<void> {
  const N = await notifications();
  if (!N) return;
  try {
    if (!(await N.getPermissionsAsync()).granted) return;
    await N.cancelAllScheduledNotificationsAsync();
    for (const r of list) {
      await N.scheduleNotificationAsync({
        identifier: r.key,
        content: { title: r.title, body: r.body },
        trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: r.at },
      });
    }
  } catch {
    // Reminders are a nice extra; never let them break the app.
  }
}
