import { router, Slot } from 'expo-router';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Pressable, Text } from 'react-native';
import i18n from '@/lib/i18n';
import { AppStateProvider, useApp } from '@/lib/app-state';
import { incidentHtml } from '@/lib/incident-pdf';

// Fictional data only. "mockStored" is what the phone has saved before the test starts.
let mockStored: Record<string, unknown> = {};
jest.mock('@/lib/storage', () => ({ loadJSON: (k: string, f: unknown) => Promise.resolve(mockStored[k] ?? f), saveJSON: jest.fn() }));
jest.mock('expo-location', () => ({}));
jest.mock('@/lib/export-pdf', () => ({ canMakePdf: () => true, makePdf: jest.fn(async () => 'JVBERi0xLjQgdGVzdA==') }));
const makePdf = (jest.requireMock('@/lib/export-pdf') as { makePdf: jest.Mock }).makePdf;

/** The fake server. emailReply decides what the email endpoint answers. */
let emailReplies: object[] = [];
const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
  if (url.endsWith('/email')) return { ok: true, status: 200, json: async () => emailReplies.shift() ?? { sent: true } };
  if (init?.method === 'PUT' || init?.method === 'POST' || init?.method === 'PATCH') return { ok: true, status: 200, json: async () => ({ ok: true, created: true }) };
  return { ok: false, status: 503, json: async () => ({}) };
});
globalThis.fetch = fetchMock as unknown as typeof fetch;
const calls = (part: string) => fetchMock.mock.calls.filter(([u]) => String(u).includes(part));

const NextCalls = require('@/app/help/next').default;
const IncidentScreen = require('@/app/incident').default;

const MASJID = { id: 'm-test', name: 'Test Masjid (fictional)', address: '1 Example Road, Testville', entrances: ['Front door', 'Side door'], typicalHeadcount: 50, sample: false };
function realMasjid(adminEmail: string | null) {
  mockStored = {
    'hirasa.settings.v1': { role: 'admin', practice: false, language: 'en', welcomed: true },
    'hirasa.data.v1': { mosque: MASJID, contacts: [], team: { code: 'ABCD-EFGH', adminKey: 'test-admin-key-0123456789abcdef' }, adminEmail },
  };
}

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
const openRecord = async () => {
  await renderRouter({ _layout: Layout, index: Seed, incident: IncidentScreen }, { initialUrl: '/' });
  await fireEvent.press(await screen.findByTestId('seed'));
  await screen.findByTestId('wu-people');
};

beforeEach(() => {
  jest.clearAllMocks();
  mockStored = {};
  emailReplies = [];
});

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
  expect(calls('/api/incidents')).toHaveLength(0);
});

it('the admin writes up an incident, and one tap emails the PDF to the admin email', async () => {
  realMasjid('admin@example.org');
  await openRecord();

  await fireEvent.changeText(screen.getByTestId('wu-people'), 'Volunteer at the side door; the imam');
  expect(screen.queryByTestId('wu-policeReport')).toBeNull(); // only once police were called
  await fireEvent.press(screen.getByTestId('wu-police-came'));
  await fireEvent.changeText(screen.getByTestId('wu-policeReport'), 'R-2041');
  await fireEvent.changeText(screen.getByTestId('wu-writtenBy'), 'Admin');
  await fireEvent.press(screen.getByTestId('incident-save'));
  expect(await screen.findByText('Saved.')).toBeTruthy();
  const [saved] = incidents();
  expect(saved.writeUp).toMatchObject({ people: 'Volunteer at the side door; the imam', police: 'came', policeReport: 'R-2041', writtenBy: 'Admin' });
  expect(saved.writeUp.updatedAt).toEqual(expect.any(String));

  expect(screen.getByText('Sends this report as a PDF to admin@example.org.')).toBeTruthy();
  // An unsaved change is saved before the PDF is made, so the PDF matches what's on screen.
  await fireEvent.changeText(screen.getByTestId('wu-followUp'), 'Ask the board about a bag check.');
  await fireEvent.press(screen.getByTestId('incident-email'));
  expect(await screen.findByText('Sent to admin@example.org.')).toBeTruthy();

  const html = makePdf.mock.calls[0][0] as string;
  expect(html).toContain('Ask the board about a bag check.');
  expect(html).toContain('Came to the masjid');
  expect(html).toContain('R-2041');
  const [url, init] = calls('/email')[0];
  expect(url).toContain(`/api/incidents/${saved.id}/email`);
  const body = JSON.parse(String(init!.body));
  expect(body).toMatchObject({ pdf: 'JVBERi0xLjQgdGVzdA==', subject: expect.stringMatching(/^Incident report: Test Masjid/) });
  expect(body).not.toHaveProperty('to'); // the server decides where it goes
  expect(init!.headers).toMatchObject({ 'x-admin-key': 'test-admin-key-0123456789abcdef' });
});

it('if the server is missing the email, the phone sends it and tries once more', async () => {
  realMasjid('admin@example.org');
  emailReplies = [{ sent: false, reason: 'noEmail' }, { sent: true }];
  await openRecord();
  await fireEvent.press(screen.getByTestId('incident-email'));
  expect(await screen.findByText('Sent to admin@example.org.')).toBeTruthy();
  expect(calls('/email')).toHaveLength(2);
  const put = calls('/api/mosques').find(([, i]) => i?.method === 'PUT');
  expect(JSON.parse(String(put![1]!.body)).adminEmail).toBe('admin@example.org');
});

it('says so calmly when email is not set up on the server', async () => {
  realMasjid('admin@example.org');
  emailReplies = [{ sent: false, reason: 'emailNotSetUp' }];
  await openRecord();
  await fireEvent.press(screen.getByTestId('incident-email'));
  expect(await screen.findByText("Email isn't set up on the Hirasa server yet. The report is still saved here.")).toBeTruthy();
});

it('with no admin email, it asks for one instead of offering to send', async () => {
  realMasjid(null);
  await openRecord();
  expect(screen.queryByTestId('incident-email')).toBeNull();
  expect(screen.getByText('Add your email to get incident reports as PDFs.')).toBeTruthy();
  expect(screen.getByTestId('incident-add-email')).toBeTruthy();
});

it('practice records are never emailed', async () => {
  await openRecord(); // sample masjid: every record is practice
  expect(screen.queryByTestId('incident-email')).toBeNull();
  expect(screen.getByText('Practice records stay on this phone and are never emailed.')).toBeTruthy();
  expect(calls('/email')).toHaveLength(0);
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
