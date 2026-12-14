import type { TFunction } from 'i18next';
import type { Incident, Mosque } from '@hirasa/shared';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Escapes and keeps the writer's line breaks. */
const text = (s: string) => esc(s).replace(/\n/g, '<br>');

export type PdfInput = {
  incident: Incident;
  mosque: Pick<Mosque, 'name' | 'address'>;
  t: TFunction;
  lang: string;
  rtl: boolean;
  /** When it was exported; a parameter so tests are stable. */
  now?: Date;
};

export function incidentTitle(i: Pick<Incident, 'reportKind' | 'type'>, t: TFunction): string {
  return i.reportKind ? t(`report.kinds.${i.reportKind}`) : t(`help.types.${i.type}`);
}

/** A one-page, print-friendly incident report. Everything the user typed is escaped. */
export function incidentHtml({ incident: i, mosque, t, lang, rtl, now = new Date() }: PdfInput): string {
  const w = i.writeUp;
  const none = t('incident.pdf.blank');
  const when = (iso: string) => new Date(iso).toLocaleString(lang, { dateStyle: 'full', timeStyle: 'short' });
  const row = (label: string, value: string | undefined) =>
    `<tr><th>${esc(label)}</th><td>${value ? text(value) : `<span class="blank">${esc(none)}</span>`}</td></tr>`;
  const block = (label: string, value: string | undefined) =>
    `<h3>${esc(label)}</h3><p>${value ? text(value) : `<span class="blank">${esc(none)}</span>`}</p>`;

  return `<!DOCTYPE html>
<html lang="${esc(lang)}" dir="${rtl ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<title>${esc(t('incident.pdf.heading'))}</title>
<style>
  @page { margin: 18mm; }
  body { font-family: -apple-system, 'Helvetica Neue', Arial, 'Noto Sans Arabic', sans-serif; color: #1f2a24; font-size: 12pt; line-height: 1.45; margin: 0; }
  h1 { font-size: 20pt; margin: 0 0 2pt; }
  h2 { font-size: 13pt; margin: 18pt 0 6pt; padding-bottom: 3pt; border-bottom: 1px solid #b9c2bb; }
  h3 { font-size: 11pt; margin: 10pt 0 2pt; }
  p { margin: 0; }
  .sub { color: #4b5a51; margin: 0 0 4pt; }
  .stamp { border: 2px solid #9a3b2e; color: #9a3b2e; font-weight: bold; padding: 6pt 8pt; margin: 10pt 0; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: start; vertical-align: top; padding: 4pt 6pt 4pt 0; }
  th { width: 34%; color: #4b5a51; font-weight: normal; }
  .blank { color: #8a958e; }
  .foot { margin-top: 24pt; font-size: 9pt; color: #6b776f; border-top: 1px solid #d5dbd6; padding-top: 6pt; }
  .sign { margin-top: 28pt; }
  .line { display: inline-block; min-width: 55%; border-bottom: 1px solid #1f2a24; height: 14pt; }
</style>
</head>
<body>
  <h1>${esc(t('incident.pdf.heading'))}</h1>
  <p class="sub">${esc(mosque.name)}${mosque.address ? ` · ${esc(mosque.address)}` : ''}</p>
  ${i.practice ? `<div class="stamp">${esc(t('incident.pdf.practiceStamp'))}</div>` : ''}

  <h2>${esc(t('incident.pdf.summary'))}</h2>
  <table>
    ${row(t('incident.pdf.what'), incidentTitle(i, t))}
    ${row(t('incident.pdf.when'), when(i.createdAt))}
    ${row(t('incident.where'), i.entrance)}
    ${row(t('incident.pdf.source'), i.source === 'report' ? t('incidents.fromReport') : t('incidents.fromHelp'))}
    ${row(t('incident.pdf.status'), i.status === 'resolved' ? t('incidents.resolved') : t('incidents.open'))}
    ${row(t('incident.pdf.recordId'), i.id)}
  </table>

  ${block(t('incident.whatHappened'), i.description)}

  <h2>${esc(t('incident.writeUp'))}</h2>
  ${block(t('incident.people'), w?.people)}
  ${block(t('incident.actions'), w?.actions)}
  <table>
    ${row(t('incident.police'), w?.police ? t(`incident.policeStatus.${w.police}`) : undefined)}
    ${row(t('incident.policeReport'), w?.policeReport)}
    ${row(t('incident.injuries'), w?.injuries)}
    ${row(t('incident.damage'), w?.damage)}
  </table>
  ${block(t('incident.followUp'), w?.followUp)}

  <div class="sign">
    <table>
      ${row(t('incident.writtenBy'), w?.writtenBy)}
      ${row(t('incident.pdf.lastUpdated'), w?.updatedAt ? when(w.updatedAt) : undefined)}
      <tr><th>${esc(t('incident.pdf.signature'))}</th><td><span class="line"></span></td></tr>
    </table>
  </div>

  <p class="foot">${esc(t('incident.pdf.footer', { date: when(now.toISOString()) }))}</p>
</body>
</html>`;
}
