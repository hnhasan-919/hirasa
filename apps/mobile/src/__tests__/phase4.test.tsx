import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import { AppStateProvider, useApp } from '@/lib/app-state';
import '@/lib/i18n';

// The sample masjid and its fictional sample volunteers only.
jest.mock('@/lib/storage', () => ({ loadJSON: (_k: string, f: unknown) => Promise.resolve(f), saveJSON: jest.fn() }));
jest.mock('expo-location', () => ({}));
globalThis.fetch = jest.fn(async () => ({ ok: false, status: 503, json: async () => ({}) })) as unknown as typeof fetch;

const Home = require('@/app/(admin)/home').default;
const Assessment = require('@/app/assessment').default;
const Teach = require('@/app/teach').default;
const Grant = require('@/app/grant').default;

function Probe() {
  const { members, assessment } = useApp();
  return <Text testID="probe">{JSON.stringify({ lessons: Object.fromEntries(members.map((m) => [m.name, m.lessons])), answers: assessment.answers })}</Text>;
}
const Wrap = (C: React.ComponentType) =>
  function Wrapped() {
    return (
      <AppStateProvider>
        <C />
        <Probe />
      </AppStateProvider>
    );
  };
const probe = () => JSON.parse(String(screen.getByTestId('probe').props.children));

function HomeAndAssessment() {
  return (
    <AppStateProvider>
      <Home />
      <Assessment />
      <Probe />
    </AppStateProvider>
  );
}

it('the readiness score on Home rises as the self-assessment is answered', async () => {
  await renderRouter({ index: HomeAndAssessment }, { initialUrl: '/' });
  expect((await screen.findByTestId('readiness-score')).props.children).toBe('0'); // sample masjid
  await fireEvent.press(screen.getByTestId('q-planWritten-yes'));
  await fireEvent.press(screen.getByTestId('q-planReviewed-yes'));
  await fireEvent.press(screen.getByTestId('q-planLead-yes'));
  await fireEvent.press(screen.getByTestId('q-camerasCover-partly'));
  expect(screen.getByTestId('readiness-score').props.children).toBe('4'); // 25 x 3.5 / 25
});

it('the self-assessment saves answers, counts progress, and a second tap clears an answer', async () => {
  await renderRouter({ assessment: Wrap(Assessment) }, { initialUrl: '/assessment' });
  expect(await screen.findByText(/^0 of 25 answered$/i)).toBeTruthy();
  await fireEvent.press(screen.getByTestId('q-planWritten-yes'));
  await fireEvent.press(screen.getByTestId('q-camerasCover-no'));
  expect(screen.getByText(/^2 of 25 answered$/i)).toBeTruthy();
  expect(probe().answers).toEqual({ planWritten: 'yes', camerasCover: 'no' });
  await fireEvent.press(screen.getByTestId('q-camerasCover-no'));
  expect(probe().answers).toEqual({ planWritten: 'yes' });
});

it('teach mode: walk through a lesson, reveal quiz answers, then credit the volunteers who attended', async () => {
  await renderRouter({ teach: Wrap(Teach) }, { initialUrl: '/teach' });
  await fireEvent.press(await screen.findByTestId('teach-reporting'));
  expect(screen.getByTestId('teach-title').props.children).toBe('When to report');
  for (let i = 0; i < 4; i++) await fireEvent.press(screen.getByTestId('teach-next'));
  expect(screen.getByText(/^Question 1 of 3$/i)).toBeTruthy();
  expect(screen.queryByTestId('teach-why')).toBeNull(); // hidden until the admin reveals it
  await fireEvent.press(screen.getByTestId('teach-reveal'));
  expect(screen.getByTestId('teach-why')).toBeTruthy();
  for (let i = 0; i < 3; i++) await fireEvent.press(screen.getByTestId('teach-next'));

  expect(screen.getByText('Who was here?')).toBeTruthy();
  // Yusuf and Amina already finished it; Bilal hasn't.
  expect(screen.getByText(/Yusuf \(sample\) · already done/)).toBeTruthy();
  await fireEvent.press(screen.getByTestId('attend-mem-sample-3'));
  await fireEvent.press(screen.getByTestId('teach-credit'));
  expect(await screen.findByText('Done. The lesson now counts for everyone you chose (1).')).toBeTruthy();
  expect(probe().lessons['Bilal (sample)']).toEqual(['greeting', 'reporting']);
});

it('the grant draft waits for a real masjid', async () => {
  await renderRouter({ grant: Wrap(Grant) }, { initialUrl: '/grant' });
  expect(await screen.findByText('This is the sample masjid. Set up your own masjid before drafting a grant.')).toBeTruthy();
  expect(screen.queryByTestId('grant-text')).toBeNull();
});
