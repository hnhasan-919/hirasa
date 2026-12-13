import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import { AppStateProvider, useApp } from '@/lib/app-state';
import '@/lib/i18n';

// Fictional data only.
jest.mock('@/lib/storage', () => ({ loadJSON: (_k: string, f: unknown) => Promise.resolve(f), saveJSON: jest.fn() }));
const Welcome = require('@/app/welcome').default;
const fetchMock = jest.fn();
const res = (status: number, body: unknown) => ({ ok: status < 300, status, json: async () => body });
const mosque = { id: 'm-x', name: 'Test Masjid', address: '1 Example Road, Testville', entrances: ['Front door'], typicalHeadcount: 10, adminName: 'Sample Admin', sample: false };

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string, init: RequestInit = {}) => {
    if (url.includes('/api/team')) return init.headers && (init.headers as Record<string, string>)['x-team-code'] === 'ABCD-EFGH' ? res(200, { mosque, contacts: [] }) : res(404, {});
    if (url.includes('/api/members') && init.method === 'POST')
      return res(201, { member: { id: 'mem-1', name: 'Sam', role: 'volunteer', lessons: [], certs: [], joinedAt: new Date().toISOString() }, memberKey: 'k'.repeat(32) });
    if (url.includes('/api/shifts')) return res(200, { shifts: [] });
    return res(503, {});
  });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

function Probe() {
  const { role, welcomed, language, team } = useApp();
  return <Text testID="probe">{JSON.stringify({ role, welcomed: !!welcomed, language, team: team?.code ?? null })}</Text>;
}
const probe = () => JSON.parse(String(screen.getByTestId('probe').props.children));
function Wrapped() {
  return (
    <AppStateProvider>
      <Welcome />
      <Probe />
    </AppStateProvider>
  );
}
const VolunteerHome = () => <Text>Volunteer home</Text>;
const MasjidSetup = () => <Text>Masjid setup</Text>;
const render = () => renderRouter({ index: Wrapped, today: VolunteerHome, setup: MasjidSetup }, { initialUrl: '/' });

it('a volunteer picks a language, enters the code, confirms the masjid and admin, then lands on the volunteer home', async () => {
  await render();
  expect(await screen.findByText('Choose your language')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('lang-ar'));
  expect(probe().language).toBe('ar');
  expect(await screen.findByText('اختر لغتك')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('lang-en'));
  await fireEvent.press(screen.getByTestId('welcome-next'));
  await fireEvent.press(screen.getByTestId('welcome-volunteer'));

  await fireEvent.changeText(screen.getByTestId('join-code'), 'zzzz-zzzz');
  await fireEvent.changeText(screen.getByTestId('join-name'), 'Sam');
  await fireEvent.press(screen.getByTestId('join-button'));
  expect(await screen.findByText("We couldn't find that code. Check it with your admin.")).toBeTruthy();

  await fireEvent.changeText(screen.getByTestId('join-code'), 'abcd-efgh');
  await fireEvent.press(screen.getByTestId('join-button'));
  expect((await screen.findByTestId('join-confirm-masjid')).props.children).toBe('Test Masjid');
  expect(screen.getByText('Invited by Sample Admin')).toBeTruthy();
  expect(probe()).toMatchObject({ welcomed: false, team: null }); // nothing joined until confirmed

  await fireEvent.press(screen.getByTestId('join-confirm'));
  expect(await screen.findByText('Volunteer home')).toBeTruthy();
});

it("saying it's not their masjid closes the popup without joining", async () => {
  await render();
  await fireEvent.press(await screen.findByTestId('welcome-next'));
  await fireEvent.press(screen.getByTestId('welcome-volunteer'));
  await fireEvent.changeText(screen.getByTestId('join-code'), 'ABCD-EFGH');
  await fireEvent.changeText(screen.getByTestId('join-name'), 'Sam');
  await fireEvent.press(screen.getByTestId('join-button'));
  await fireEvent.press(await screen.findByTestId('join-cancel'));
  expect(screen.queryByTestId('join-confirm')).toBeNull();
  expect(probe()).toMatchObject({ welcomed: false, team: null, role: 'admin' });
  expect(fetchMock.mock.calls.some(([u, i]) => u.includes('/api/members') && i?.method === 'POST')).toBe(false);
});

it('an admin picks a language, then goes straight to masjid setup', async () => {
  await render();
  await fireEvent.press(await screen.findByTestId('welcome-next'));
  await fireEvent.press(screen.getByTestId('welcome-admin'));
  expect(await screen.findByText('Masjid setup')).toBeTruthy();
});

it('only offers volunteer and admin, not masjid-goers', async () => {
  await render();
  await fireEvent.press(await screen.findByTestId('welcome-next'));
  expect(screen.getByTestId('welcome-volunteer')).toBeTruthy();
  expect(screen.getByTestId('welcome-admin')).toBeTruthy();
  expect(screen.queryByTestId('welcome-congregant')).toBeNull();
});
