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
  await fireEvent.press(screen.getByTestId('setup-save'));

  expect(await screen.findByText('Saved on this phone. Team sharing turns on once the Hirasa server is set up.')).toBeTruthy();
  expect(probe()).toMatchObject({ usingSample: false, contacts: 0 });
});
