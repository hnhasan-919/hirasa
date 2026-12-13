import i18n from '@/lib/i18n';
import { DOWNLOAD_URL, inviteMessage } from '@/components/team-code';

it('the invite has the download link and the team code, in English and Arabic', async () => {
  expect(DOWNLOAD_URL).toBe('https://hirasa.vercel.app/download');
  const en = inviteMessage(i18n.t, 'ABCD-EFGH');
  expect(en).toContain('https://hirasa.vercel.app/download');
  expect(en).toContain('ABCD-EFGH');
  expect(en).toContain('choose Volunteer');
  await i18n.changeLanguage('ar');
  const ar = inviteMessage(i18n.t, 'ABCD-EFGH');
  expect(ar).toContain('https://hirasa.vercel.app/download');
  expect(ar).toContain('ABCD-EFGH');
  expect(ar).toContain('«متطوع»');
  await i18n.changeLanguage('en');
});
