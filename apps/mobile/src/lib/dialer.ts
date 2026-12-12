import * as Linking from 'expo-linking';
import { telUrl, type HelpNowPlan } from '@hirasa/shared';

export type DialResult = 'dialed' | 'practice' | 'failed';

/**
 * Opens the phone's OWN dialer with 911. Hirasa never places the call itself (no VoIP).
 * In practice mode this returns 'practice' and never touches the dialer.
 */
export async function openEmergencyDialer(plan: HelpNowPlan): Promise<DialResult> {
  if (plan.practice || !plan.dialNumber) return 'practice';
  const url = telUrl(plan.dialNumber, { practice: plan.practice });
  if (!url) return 'practice';
  try {
    await Linking.openURL(url);
    return 'dialed';
  } catch {
    return 'failed';
  }
}

/** Opens the dialer for a non-emergency contact (police line, CAIR, hospital). Blocked in practice mode. */
export async function callContact(phone: string, practice: boolean): Promise<DialResult> {
  const url = telUrl(phone, { practice });
  if (!url) return 'practice';
  try {
    await Linking.openURL(url);
    return 'dialed';
  } catch {
    return 'failed';
  }
}
