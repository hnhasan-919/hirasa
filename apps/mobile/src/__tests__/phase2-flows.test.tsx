import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import { AppStateProvider, useApp } from '@/lib/app-state';
import '@/lib/i18n';

jest.mock('@/lib/storage', () => ({ loadJSON: (_k: string, f: unknown) => Promise.resolve(f), saveJSON: jest.fn() }));
jest.mock('expo-location', () => ({}));

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

const Report = require('@/app/(volunteer)/report').default;
const Setup = require('@/app/setup').default;

function Wrap(C: React.ComponentType) {
  return function Wrapped() {
    return (
      <AppStateProvider>
        <C />
        <Probe />
      </AppStateProvider>
    );
  };
}
function Probe() {
  const { contacts, usingSample, incidents } = useApp();
  return <Text testID="probe">{JSON.stringify({ contacts: contacts.length, usingSample, incidents: incidents.length })}</Text>;
}
const probe = () => JSON.parse(String(screen.getByTestId('probe').props.children));

it('a report made in practice mode is saved on the phone and never sent anywhere', async () => {
  await renderRouter({ index: Wrap(Report) }, { initialUrl: '/' });
  await fireEvent.press(await screen.findByTestId('report-kind-vehicle'));
  await fireEvent.changeText(screen.getByTestId('report-details'), 'Car idling by the side door for 20 minutes');
  await fireEvent.press(screen.getByTestId('report-send'));
  expect(await screen.findByText('Thank you. Your report is saved.')).toBeTruthy();
  expect(screen.getByText('Practice record — saved on this phone only.')).toBeTruthy();
  expect(probe().incidents).toBe(1);
  expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining('/api/incidents'), expect.anything());
});

it('a report needs a "what" before it can be sent', async () => {
  await renderRouter({ index: Wrap(Report) }, { initialUrl: '/' });
  await fireEvent.press(await screen.findByTestId('report-send'));
  expect(await screen.findByText('Choose what you noticed first.')).toBeTruthy();
  expect(probe().incidents).toBe(0);
});

it('setup starts empty, saves on the phone when the server is not ready, and never invents contacts', async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 503, json: async () => ({}) });
  await renderRouter({ index: Wrap(Setup) }, { initialUrl: '/' });
  expect(probe()).toMatchObject({ usingSample: true, contacts: 5 }); // sample contacts while exploring

  expect(screen.getByTestId('setup-name').props.value).toBe(''); // no sample data in a real form
  await fireEvent.press(screen.getByTestId('setup-save'));
  expect(await screen.findByText('Please add the masjid name, address, and at least one entrance.')).toBeTruthy();

  await fireEvent.changeText(screen.getByTestId('setup-name'), 'Test Masjid');
  await fireEvent.changeText(screen.getByTestId('setup-address'), '1 Example Road, Testville');
  await fireEvent.changeText(screen.getByTestId('setup-entrance'), 'Front door');
  await fireEvent.changeText(screen.getByTestId('setup-email'), 'admin@example.org');
  await fireEvent.press(screen.getByTestId('setup-save'));

  expect(await screen.findByText('Saved on this phone. Team sharing turns on once the Hirasa server is set up.')).toBeTruthy();
  expect(probe()).toMatchObject({ usingSample: false, contacts: 0 });
});

const More = require('@/app/(admin)/more').default;
function SetupAndMore() {
  return (
    <>
      <Setup />
      <More />
    </>
  );
}
const ADMIN_KEY = 'test-admin-key-0123456789abcdef';
async function setUpRealMasjid() {
  await renderRouter({ index: Wrap(SetupAndMore) }, { initialUrl: '/' });
  expect(screen.queryByTestId('more-delete')).toBeNull(); // nothing to delete while exploring the sample
  await fireEvent.changeText(await screen.findByTestId('setup-name'), 'Test Masjid');
  await fireEvent.changeText(screen.getByTestId('setup-address'), '1 Example Road, Testville');
  await fireEvent.changeText(screen.getByTestId('setup-entrance'), 'Front door');
  await fireEvent.changeText(screen.getByTestId('setup-email'), 'admin@example.org');
  await fireEvent.press(screen.getByTestId('setup-save'));
  expect(await screen.findByText('Shared with your team.')).toBeTruthy();
  expect(probe().usingSample).toBe(false);
}
const registered = (init: RequestInit) => {
  const body = JSON.parse(String(init.body));
  return { ok: true, status: 201, json: async () => ({ mosque: { ...body.mosque, id: 'm-test', sample: false }, teamCode: 'ABCD-EFGH', adminKey: ADMIN_KEY }) };
};

it('the admin can delete the masjid: it is erased on the server first, then on the phone', async () => {
  fetchMock.mockImplementation(async (_url: string, init: RequestInit) =>
    init.method === 'POST' ? registered(init) : { ok: true, status: 200, json: async () => ({ ok: true }) },
  );
  await setUpRealMasjid();

  await fireEvent.press(screen.getByTestId('more-delete'));
  expect(screen.getByText('Delete this masjid?')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('more-delete-confirm'));

  expect(await screen.findByText("Your masjid was deleted. You're back to the sample masjid.")).toBeTruthy();
  const del = fetchMock.mock.calls.find(([, init]) => init.method === 'DELETE');
  expect(del?.[0]).toMatch(/\/api\/mosques$/);
  expect(del?.[1].headers['x-admin-key']).toBe(ADMIN_KEY);
  expect(probe()).toMatchObject({ usingSample: true });
});

it('if the server cannot be reached, nothing is deleted and the admin can try again', async () => {
  fetchMock.mockImplementation(async (_url: string, init: RequestInit) => {
    if (init.method === 'POST') return registered(init);
    throw new TypeError('Network request failed');
  });
  await setUpRealMasjid();

  await fireEvent.press(screen.getByTestId('more-delete'));
  await fireEvent.press(screen.getByTestId('more-delete-confirm'));
  expect(await screen.findByText('Nothing was deleted. Check your connection and try again.')).toBeTruthy();
  expect(probe().usingSample).toBe(false);
  expect(screen.getByTestId('more-delete')).toBeTruthy();
});
