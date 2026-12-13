import * as Linking from 'expo-linking';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Pressable, Text } from 'react-native';
import { buildServices, DEFAULT_SCHEDULE, localYMD, sampleDays } from '@hirasa/shared';
import { AppStateProvider, useApp } from '@/lib/app-state';
import '@/lib/i18n';

jest.mock('expo-linking', () => ({ ...jest.requireActual('expo-linking'), openURL: jest.fn(() => Promise.resolve(true)) }));
jest.mock('@/lib/storage', () => ({ loadJSON: (_k: string, f: unknown) => Promise.resolve(f), saveJSON: jest.fn() }));
jest.mock('expo-location', () => ({}));
const openURL = Linking.openURL as jest.Mock;

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  openURL.mockClear();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

const Lesson = require('@/app/lesson').default;
const Service = require('@/app/service').default;
const Learn = require('@/app/(volunteer)/learn').default;
const Today = require('@/app/(volunteer)/today').default;

/** Test helper: shows app state and offers shortcuts. */
function Probe() {
  const { lessonsDone, shifts, myId, setPractice, setRole, completeLesson } = useApp();
  const mine = shifts.filter((s) => s.memberId === myId).map((s) => `${s.serviceId}|${s.post}`);
  return (
    <>
      <Text testID="probe">{JSON.stringify({ lessonsDone, mine })}</Text>
      <Pressable testID="practice-off" onPress={() => setPractice(false)} />
      <Pressable testID="be-volunteer" onPress={() => setRole('volunteer')} />
      <Pressable testID="finish-lessons" onPress={() => (['greeting', 'reporting', 'helpNow'] as const).forEach(completeLesson)} />
    </>
  );
}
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
const probe = () => JSON.parse(String(screen.getByTestId('probe').props.children));
const tonight = buildServices(sampleDays(), DEFAULT_SCHEDULE).find((s) => s.date === localYMD() && s.kind === 'qadr')!;

it('a lesson: read the sections, a wrong answer explains and lets you retry, then the lesson is marked done', async () => {
  await renderRouter({ lesson: Wrap(Lesson) }, { initialUrl: '/lesson?id=greeting' });
  expect(await screen.findByText('Every guest is welcome')).toBeTruthy();
  for (let i = 0; i < 4; i++) await fireEvent.press(screen.getByTestId('lesson-next'));
  // DEBUG

  expect(screen.getByText(/^Question 1 of 3$/i)).toBeTruthy();
  await fireEvent.press(screen.getByTestId('answer-0')); // "Ask to see their ID"
  expect(screen.getByText('Not quite.')).toBeTruthy();
  expect(screen.queryByTestId('quiz-next')).toBeNull();
  await fireEvent.press(screen.getByTestId('quiz-retry'));
  await fireEvent.press(screen.getByTestId('answer-1')); // greet warmly
  expect(screen.getByText("That's right.")).toBeTruthy();
  await fireEvent.press(screen.getByTestId('quiz-next'));
  await fireEvent.press(screen.getByTestId('answer-2'));
  await fireEvent.press(screen.getByTestId('quiz-next'));
  expect(probe().lessonsDone).toEqual([]); // not done until the last answer
  await fireEvent.press(screen.getByTestId('answer-0'));
  await fireEvent.press(screen.getByTestId('quiz-next'));

  expect(await screen.findByText('Lesson complete. Well done.')).toBeTruthy();
  expect(probe().lessonsDone).toEqual(['greeting']);
});

it("the Help now lesson's practice run never opens the dialer, even with practice mode off", async () => {
  await renderRouter({ lesson: Wrap(Lesson) }, { initialUrl: '/lesson?id=helpNow' });
  await fireEvent.press(await screen.findByTestId('practice-off'));
  await fireEvent.press(screen.getByTestId('lesson-next'));
  await fireEvent.press(screen.getByTestId('lesson-next'));
  expect(screen.queryByTestId('lesson-next')).toBeNull(); // must do the practice run first
  await fireEvent.press(screen.getByTestId('practice-medical'));
  expect(screen.getByTestId('practice-result')).toBeTruthy();
  expect(screen.getByText('The address is 123 Sample Street, Springfield.')).toBeTruthy();
  expect(openURL).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
  expect(screen.getByTestId('lesson-next')).toBeTruthy();
});

it('Learn shows required lessons and progress', async () => {
  await renderRouter({ index: Wrap(Learn) }, { initialUrl: '/' });
  expect(await screen.findByText('0 of 3 required lessons done')).toBeTruthy();
  expect(screen.getAllByText(/^Required before your first shift$/i)).toHaveLength(3);
  await fireEvent.press(screen.getByTestId('finish-lessons'));
  expect(await screen.findByText("You're ready to take shifts.")).toBeTruthy();
});

it('on the sample masjid, a volunteer must finish the lessons, then can take a post; nothing goes to the server', async () => {
  await renderRouter({ service: Wrap(Service) }, { initialUrl: `/service?id=${encodeURIComponent(tonight.id)}` });
  await fireEvent.press(await screen.findByTestId('be-volunteer'));
  // Sample volunteers already hold the first two posts tonight.
  expect(screen.getByText(/^Yusuf \(sample\)$/i)).toBeTruthy();
  expect(screen.getByText('Finish the 3 required lessons in Learn before your first shift.')).toBeTruthy();
  expect(screen.queryByTestId('claim-Parking lot')).toBeNull(); // no "take this post" until trained

  await fireEvent.press(screen.getByTestId('finish-lessons'));
  await fireEvent.press(screen.getByTestId('claim-Parking lot'));
  expect(await screen.findByText(/This post is yours/)).toBeTruthy();
  expect(probe().mine).toEqual([`${tonight.id}|Parking lot`]);
  expect(screen.queryByTestId("claim-Women's entrance")).toBeNull(); // one post per service

  await fireEvent.press(screen.getByTestId('release-Parking lot'));
  expect(probe().mine).toEqual([]);
  expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining('/api/shifts'), expect.anything());
});

it('the admin can assign a sample volunteer and raise the risk for one service', async () => {
  await renderRouter({ service: Wrap(Service) }, { initialUrl: `/service?id=${encodeURIComponent(tonight.id)}` });
  expect(await screen.findByText('2 of 4 posts filled')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('assign-Parking lot'));
  await fireEvent.press(screen.getByTestId('assign-Parking lot-mem-sample-3'));
  expect(await screen.findByText('3 of 4 posts filled')).toBeTruthy();
  expect(screen.getByText(/^Bilal \(sample\)$/i)).toBeTruthy();
  await fireEvent.press(screen.getByTestId('risk-low'));
  expect(await screen.findByText('✓ All posts filled')).toBeTruthy(); // low risk needs 1 post
});

it('joining a real team asks for a first name and sends only that', async () => {
  const mosque = { id: 'm-x', name: 'Test Masjid', address: '1 Example Road, Testville', entrances: ['Front door'], typicalHeadcount: 10, sample: false };
  fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
    if (url.includes('/api/team')) return { ok: true, status: 200, json: async () => ({ mosque, contacts: [], schedule: { briefing: 'Radios are in the office.' } }) };
    if (url.includes('/api/members') && init.method === 'POST')
      return { ok: true, status: 201, json: async () => ({ member: { id: 'mem-1', name: 'Sam', role: 'volunteer', lessons: [], certs: [], joinedAt: new Date().toISOString() }, memberKey: 'k'.repeat(32) }) };
    if (url.includes('/api/shifts')) return { ok: true, status: 200, json: async () => ({ shifts: [] }) };
    return { ok: false, status: 503, json: async () => ({}) };
  });
  await renderRouter({ index: Wrap(Today) }, { initialUrl: '/' });
  await fireEvent.changeText(await screen.findByTestId('join-code'), 'abcd-efgh');
  await fireEvent.press(screen.getByTestId('join-button'));
  expect(await screen.findByText('Please add your first name.')).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('join-name'), ' Sam ');
  await fireEvent.press(screen.getByTestId('join-button'));
  // A popup shows which masjid the code belongs to before joining.
  expect((await screen.findByTestId('join-confirm-masjid')).props.children).toBe('Test Masjid');
  expect(fetchMock.mock.calls.some(([u, i]) => u.includes('/api/members') && i.method === 'POST')).toBe(false);
  await fireEvent.press(screen.getByTestId('join-confirm'));

  expect(await screen.findByTestId('briefing-text')).toBeTruthy();
  const add = fetchMock.mock.calls.find(([u, i]) => u.includes('/api/members') && i.method === 'POST');
  expect(JSON.parse(add![1].body)).toEqual({ name: 'Sam' });
  expect(add![1].headers['x-team-code']).toBe('ABCD-EFGH');
});
