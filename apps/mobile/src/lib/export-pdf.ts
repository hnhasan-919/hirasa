import * as Print from 'expo-print';
import { Platform } from 'react-native';

/** Browsers can't make a PDF file here, so emailing reports works from the phone app. */
export const canMakePdf = () => Platform.OS !== 'web';

/** Turns the report HTML into a PDF on the phone and returns it as base64, or null if it couldn't. */
export async function makePdf(html: string): Promise<string | null> {
  if (!canMakePdf()) return null;
  try {
    const { base64 } = await Print.printToFileAsync({ html, base64: true });
    return base64 ?? null;
  } catch {
    return null;
  }
}
