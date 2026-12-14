import { router, Slot } from 'expo-router';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Pressable, Text } from 'react-native';
import i18n from '@/lib/i18n';
import { AppStateProvider, useApp } from '@/lib/app-state';
import { incidentHtml } from '@/lib/incident-pdf';

// The fictional sample masjid only; nothing reaches a server.
jest.mock('@/lib/storage', () => ({ loadJSON: (_k: string, f: unknown) => Promise.resolve(f), saveJSON: jest.fn() }));
jest.mock('expo-location', () => ({}));
jest.mock('@/lib/export-pdf', () => ({
  canEmailPdf: jest.fn(async () => true),
  emailPdf: jest.fn(async () => 'ok'),
  sharePdf: jest.fn(async () => 'ok'),
}));
const fetchMock = jest.fn(async () => ({ ok: false, status: 503, json: async () => ({}) }));
globalThis.fetch = fetchMock as unknown as typeof fetch;
const exportPdf = jest.requireMock('@/lib/export-pdf') as { emailPdf: jest.Mock; sharePdf: jest.Mock };

const NextCalls = require('@/app/help/next').default;
const IncidentScreen = require('@/app/incident').default;

function Probe() {
  const { incidents } = useApp();
  return <Text testID="probe">{JSON.stringify(incidents)}</Text>;
}
const incidents = () => JSON.parse(String(screen.getByTestId('probe').props.children));

function Layout() {
  return (
    <AppStateProvider>
      <Slot />
      <Probe />
    </AppStateProvider>
  );
}

/** Adds one record the way a volunteer report would, then opens it like the admin's log does. */
function Seed() {
  const { addIncident } = useApp();
  return (
    <Pressable
      testID="seed"
      onPress={() => {
        const i = addIncident({ type: 'suspicious', source: 'report', reportKind: 'item', description: 'Bag left by the shoe racks.', practice: false });
        router.push({ pathname: '/incident', params: { id: i.id } });
      }}>
      <Text>seed</Text>
    </Pressable>
  );
}

beforeEach(() => jest.clearAllMocks());

it('after Help now, the record can say what happened and where', async () => {
  await renderRouter({ _layout: Layout, 'help/next': NextCalls }, { initialUrl: '/help/next?type=fire' });
  await fireEvent.press(await screen.findByTestId('record-start'));
  await fireEvent.changeText(screen.getByTestId('record-details'), 'Smoke from the kitchen during Isha. Hall cleared.');
  await fireEvent.press(screen.getByText('Main entrance'));
  await fireEvent.press(screen.getByTestId('record-save'));
  expect(await screen.findByText('Incident record started.')).toBeTruthy();
  const [i] = incidents();
  expect(i).toMatchObject({ type: 'fire', source: 'help', description: 'Smoke from the kitchen during Isha. Hall cleared.', entrance: 'Main entrance' });
  // Sample masjid: stays on the phone.
  expect(i.practice).toBe(true);
  expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining('/api/incidents'), expect.anything());
});

it('the admin writes up an incident, and exporting saves first and builds the PDF from it', async () => {
  await renderRouter({ _layout: Layout, index: Seed, incident: IncidentScreen }, { initialUrl: '/' });
  await fireEvent.press(await screen.findByTestId('seed'));

  await fireEvent.changeText(await screen.findByTestId('wu-people'), 'Volunteer at the side door; the imam');
  await fireEvent.changeText(screen.getByTestId('wu-actions'), 'Kept people back and called the non-emergency line.');
  expect(screen.queryByTestId('wu-policeReport')).toBeNull(); // only once police were called
  await fireEvent.press(screen.getByTestId('wu-police-came'));
  await fireEvent.changeText(screen.getByTestId('wu-policeReport'), 'R-2041');
  await fireEvent.changeText(screen.getByTestId('wu-writtenBy'), 'Admin');
  await fireEvent.press(screen.getByTestId('incident-save'));
  expect(await screen.findByText('Saved.')).toBeTruthy();

  const [saved] = incidents();
  expect(saved.writeUp).toMatchObject({ people: 'Volunteer at the side door; the imam', police: 'came', policeReport: 'R-2041', writtenBy: 'Admin' });
  expect(saved.writeUp.updatedAt).toEqual(expect.any(String));

  // An unsaved change is saved before the PDF is made, so the PDF matches what's on screen.
  await fireEvent.changeText(screen.getByTestId('wu-followUp'), 'Ask the board about a bag check.');
  await fireEvent.press(screen.getByTestId('incident-email'));
  expect(exportPdf.emailPdf).toHaveBeenCalledTimes(1);
  const [html, subject] = exportPdf.emailPdf.mock.calls[0];
  expect(subject).toMatch(/^Incident report: /);
  expect(html).toContain('Ask the board about a bag check.');
  expect(html).toContain('Came to the masjid');
  expect(html).toContain('R-2041');
  expect(incidents()[0].writeUp.followUp).toBe('Ask the board about a bag check.');

  await fireEvent.press(screen.getByTestId('incident-share'));
  expect(exportPdf.sharePdf).toHaveBeenCalledTimes(1);
});

describe('incident PDF', () => {
  const base = {
    id: 'inc-test-0001',
    mosqueId: 'm',
    type: 'threat' as const,
    source: 'report' as const,
    reportKind: 'harassment' as const,
    description: 'A note left <script>alert(1)</script> on the door.\nSecond line.',
    entrance: 'Side entrance',
    status: 'open' as const,
    createdAt: '2026-03-01T20:15:00.000Z',
    practice: false,
  };
  const mosque = { name: 'Sample Masjid & Center', address: '1 Example Street' };
  const t = i18n.getFixedT('en');

  it('escapes everything typed, keeps line breaks, and marks blanks', () => {
    const html = incidentHtml({ incident: base, mosque, t, lang: 'en', rtl: false, now: new Date('2026-03-02T10:00:00Z') });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('on the door.<br>Second line.');
    expect(html).toContain('Sample Masjid &amp; Center');
    expect(html).toContain('Harassment or a threat');
    expect(html).toContain('Not filled in'); // no write-up yet
    expect(html).not.toContain('PRACTICE RECORD');
    expect(html).toContain('dir="ltr"');
  });

  it('practice records are stamped, and Arabic reads right to left', () => {
    const html = incidentHtml({ incident: { ...base, practice: true }, mosque, t: i18n.getFixedT('ar'), lang: 'ar', rtl: true });
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('سجل تدريب');
  });
});
