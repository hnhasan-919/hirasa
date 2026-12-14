import * as MailComposer from 'expo-mail-composer';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export type ExportResult = 'ok' | 'unavailable' | 'failed';

/** On the web there is no file to attach: the browser's print dialog saves it as a PDF. */
export const canEmailPdf = async () => Platform.OS !== 'web' && (await MailComposer.isAvailableAsync().catch(() => false));

/**
 * Turns the HTML into a PDF and opens the phone's mail app with it attached.
 * The admin picks who it goes to and presses send themselves; nothing is sent automatically.
 */
export async function emailPdf(html: string, subject: string, body: string): Promise<ExportResult> {
  try {
    if (!(await canEmailPdf())) return 'unavailable';
    const { uri } = await Print.printToFileAsync({ html });
    await MailComposer.composeAsync({ subject, body, attachments: [uri] });
    return 'ok';
  } catch {
    return 'failed';
  }
}

/** Opens the share sheet (Save to Files, AirDrop, Drive…), or the print dialog on the web. */
export async function sharePdf(html: string, title: string): Promise<ExportResult> {
  try {
    if (Platform.OS === 'web') return printOnWeb(html);
    const { uri } = await Print.printToFileAsync({ html });
    if (!(await Sharing.isAvailableAsync())) {
      await Print.printAsync({ uri });
      return 'ok';
    }
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: title });
    return 'ok';
  } catch {
    return 'failed';
  }
}

/** expo-print's web version prints the whole app screen, so print the report from a hidden frame instead. */
function printOnWeb(html: string): ExportResult {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  Object.assign(frame.style, { position: 'fixed', width: '0', height: '0', border: '0', right: '0', bottom: '0' });
  document.body.appendChild(frame);
  const win = frame.contentWindow;
  if (!win) {
    frame.remove();
    return 'failed';
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.addEventListener('afterprint', () => frame.remove());
  setTimeout(() => {
    win.focus();
    win.print();
  }, 50);
  return 'ok';
}
