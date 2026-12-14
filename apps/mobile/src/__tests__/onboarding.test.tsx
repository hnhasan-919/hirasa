import * as Linking from 'expo-linking';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import { AppStateProvider, useApp } from '@/lib/app-state';
import '@/lib/i18n';

// Fictional data only: example.org pages and 555-01xx numbers.
jest.mock('expo-linking', () => ({ ...jest.requireActual('expo-linking'), openURL: jest.fn(() => Promise.resolve(true)) }));
jest.mock('@/lib/storage', () => ({ loadJSON: (_k: string, f: unknown) => Promise.resolve(f), saveJSON: jest.fn() }));
jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getCurrentPositionAsync: jest.fn(async () => ({ coords: { latitude: 10.12345, longitude: 20.6789 } })),
}));

const Setup = require('@/app/setup').default;
const ADMIN_KEY = 'test-admin-key-0123456789abcdef';
const DAY = { date: '2027-03-01', hijriDay: 22, hijriMonth: 8, timings: { fajr: '05:40', dhuhr: '12:20', asr: '15:15', maghrib: '17:45', isha: '19:05' } };
const fetchMock = jest.fn();
const res = (status: number, body: unknown) => ({ ok: status < 300, status, json: async () => body });

function routes(url: string, init: RequestInit = {}) {
  const body = init.body ? JSON.parse(String(init.body)) : null;
  if (url.endsWith('/api/mosques') && init.method === 'POST') return res(201, { mosque: { ...body.mosque, id: 'm-test', sample: false }, teamCode: 'ABCD-EFGH', adminKey: ADMIN_KEY });
  if (url.endsWith('/api/mosques')) return res(200, { ok: true });
  if (url.endsWith('/api/schedule')) return res(200, { ok: true });
  if (url.includes('/api/prayer-calendar')) return res(200, { days: [DAY] });
  if (url.endsWith('/api/onboarding/prayer-times')) return res(200, { times: { fajr: '06:15', dhuhr: '13:30', isha: '20:00' }, jumuah: '13:15', source: 'https://example.org/prayer' });
  if (url.endsWith('/api/onboarding/suggestions'))
    return res(200, {
      suggestions: [
        { kind: 'police', name: 'Example Police Department', address: '1 Example Plaza', source: 'https://example.org/police' },
        { kind: 'hospital', name: 'Example General Hospital', source: 'https://example.org/hospital' },
      ],
    });
  if (url.endsWith('/api/onboarding/contact-details'))
    return res(200, { details: body.items.map((s: { kind: string }) => ({ ...s, phone: s.kind === 'police' ? '(555) 010-0100' : undefined })) });
  return res(503, {});
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string, init: RequestInit) => routes(url, init));
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

function Probe() {
  const { contacts, schedule, mosque } = useApp();
  return <Text testID="probe">{JSON.stringify({ contacts, iqamah: schedule.iqamah, jumuah: schedule.jumuahTime, website: mosque.website, lat: mosque.latitude })}</Text>;
}
const probe = () => JSON.parse(String(screen.getByTestId('probe').props.children));
function Wrapped() {
  return (
    <AppStateProvider>
      <Setup />
      <Probe />
    </AppStateProvider>
  );
}
const Home = () => <Text>Home screen</Text>;
const calls = (part: string) => fetchMock.mock.calls.filter(([u]) => String(u).includes(part));

async function details() {
  await renderRouter({ index: Wrapped, home: Home }, { initialUrl: '/' });
  expect(await screen.findByText(/^Step 1 of 4$/i)).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('setup-name'), 'Test Masjid');
  await fireEvent.changeText(screen.getByTestId('setup-address'), '1 Example Road, Testville');
  await fireEvent.changeText(screen.getByTestId('setup-entrance'), 'Front door');
  await fireEvent.changeText(screen.getByTestId('setup-email'), 'admin@example.org');
  await fireEvent.press(screen.getByTestId('setup-save'));
  await fireEvent.press(await screen.findByTestId('setup-next'));
  expect(await screen.findByText(/^Step 2 of 4$/i)).toBeTruthy();
}

it('walks through setup: website prayer times, suggested contacts confirmed twice, then the invite', async () => {
  await details();

  // Step 2: the website is required unless the masjid has none.
  await fireEvent.changeText(screen.getByTestId('prayer-website'), 'not a site');
  await fireEvent.press(screen.getByTestId('prayer-read'));
  expect(await screen.findByText('Please paste a full web address, like yourmasjid.org.')).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('prayer-website'), 'example.org/prayer');
  await fireEvent.press(screen.getByTestId('prayer-read'));
  expect(await screen.findByText('From example.org')).toBeTruthy();
  expect(screen.getByTestId('time-fajr').props.value).toBe('06:15'); // from the website
  expect(screen.getByTestId('time-asr').props.value).toBe('15:15'); // not on the page: calculated
  expect(screen.getByTestId('time-jumuah').props.value).toBe('13:15');
  expect(calls('/api/onboarding/prayer-times')[0][1].headers['x-admin-key']).toBe(ADMIN_KEY);
  await fireEvent.changeText(screen.getByTestId('time-isha'), '8:15 pm');
  await fireEvent.press(screen.getByTestId('times-correct'));

  expect(await screen.findByText(/^Step 3 of 4$/i)).toBeTruthy();
  expect(probe()).toMatchObject({ website: 'https://example.org/prayer', iqamah: { fajr: '06:15', dhuhr: '13:30', asr: '15:15', maghrib: '17:45', isha: '20:15' }, jumuah: '13:15' });

  // Step 3: suggestions appear by themselves; the admin confirms the right ones first…
  expect(await screen.findByTestId('suggest-police')).toBeTruthy();
  expect(screen.queryByTestId('contacts-details')).toBeNull();
  await fireEvent.press(screen.getByTestId('suggest-police-yes'));
  await fireEvent.press(screen.getByTestId('suggest-hospital-no'));
  await fireEvent.press(screen.getByTestId('contacts-details'));
  // …then checks the details that were filled in.
  expect((await screen.findByTestId('detail-police-phone')).props.value).toBe('(555) 010-0100');
  expect(screen.queryByTestId('detail-hospital-name')).toBeNull();
  expect(JSON.parse(String(calls('/api/onboarding/contact-details')[0][1].body)).items).toHaveLength(1);
  await fireEvent.changeText(screen.getByTestId('detail-police-phone'), '911');
  await fireEvent.press(screen.getByTestId('contacts-save'));
  expect(await screen.findByText('Use the non-emergency number here. 911 is already built in to Help now.')).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('detail-police-phone'), '(555) 010-0100');
  await fireEvent.press(screen.getByTestId('contacts-save'));

  expect(await screen.findByText(/^Step 4 of 4$/i)).toBeTruthy();
  const saved = probe().contacts;
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({ kind: 'police', name: 'Example Police Department', phone: '(555) 010-0100', source: 'https://example.org/police' });
  expect(saved[0].verifiedAt).toBeTruthy();

  // Step 4: the invite, then home.
  expect(screen.getByTestId('team-code').props.children).toBe('ABCD-EFGH');
  await fireEvent.press(screen.getByTestId('invite-done'));
  expect(await screen.findByText('Home screen')).toBeTruthy();
});

it("with no website, uses this phone's location and keeps only the times the admin changed", async () => {
  await details();
  await fireEvent.press(screen.getByTestId('prayer-no-website'));
  await fireEvent.press(screen.getByTestId('prayer-location'));
  expect(await screen.findByText('Worked out from your location')).toBeTruthy();
  expect(calls('/api/prayer-calendar').at(-1)![0]).toContain('latitude=10.1235');
  expect(screen.getByTestId('time-fajr').props.value).toBe('05:40');
  await fireEvent.changeText(screen.getByTestId('time-isha'), '20:00');
  await fireEvent.press(screen.getByTestId('times-correct'));
  expect(await screen.findByText(/^Step 3 of 4$/i)).toBeTruthy();
  expect(probe()).toMatchObject({ lat: 10.1235, iqamah: { isha: '20:00' } });
  expect(probe().website).toBeUndefined();

  await fireEvent.press(await screen.findByTestId('contacts-skip'));
  await fireEvent.press(await screen.findByTestId('invite-later'));
  expect(await screen.findByText('Home screen')).toBeTruthy();
  expect(Linking.openURL).not.toHaveBeenCalled();
});

it('when web search is not set up, says so and lets the admin skip', async () => {
  fetchMock.mockImplementation(async (url: string, init: RequestInit) => (url.includes('/api/onboarding/') ? res(503, {}) : routes(url, init)));
  await details();
  await fireEvent.changeText(screen.getByTestId('prayer-website'), 'example.org');
  await fireEvent.press(screen.getByTestId('prayer-read'));
  expect(await screen.findByText("Web search isn't set up on the server yet. You can enter these by hand.")).toBeTruthy();
  await fireEvent.press(screen.getByTestId('prayer-manual'));
  expect(await screen.findByText('Your times')).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('time-fajr'), '6:30');
  await fireEvent.press(screen.getByTestId('times-correct'));
  expect(await screen.findByText(/^Step 3 of 4$/i)).toBeTruthy();
  expect(probe()).toMatchObject({ website: 'https://example.org/', iqamah: { fajr: '06:30', isha: '19:05' } });
  expect(await screen.findByText("Web search isn't set up on the server yet. You can enter these by hand.")).toBeTruthy();
  await fireEvent.press(screen.getByTestId('contacts-skip'));
  expect(await screen.findByText(/^Step 4 of 4$/i)).toBeTruthy();
});
