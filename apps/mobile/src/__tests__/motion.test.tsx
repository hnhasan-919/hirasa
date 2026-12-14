import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { AppStateProvider } from '@/lib/app-state';
import { Button, Chip, Screen } from '@/components/ui';
import '@/lib/i18n';

jest.mock('@/lib/storage', () => ({ loadJSON: (_k: string, f: unknown) => Promise.resolve(f), saveJSON: jest.fn() }));
jest.mock('expo-location', () => ({}));
jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'light' },
  impactAsync: jest.fn(async () => {}),
  selectionAsync: jest.fn(async () => {}),
}));
globalThis.fetch = jest.fn(async () => ({ ok: false, status: 503, json: async () => ({}) })) as unknown as typeof fetch;

const wrap = async (ui: React.ReactElement) => {
  await render(<AppStateProvider>{ui}</AppStateProvider>);
  await act(async () => {});
};
const reduceMotion = (on: boolean) => jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(on);

afterEach(() => jest.restoreAllMocks());

it('a tap gives a light vibration, and the press still goes through', async () => {
  reduceMotion(false);
  const onPress = jest.fn();
  await wrap(<Button testID="b" label="Save" onPress={onPress} />);
  await fireEvent(screen.getByTestId('b'), 'pressIn');
  expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
  await fireEvent(screen.getByTestId('b'), 'pressOut');
  await fireEvent.press(screen.getByTestId('b'));
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('chips use the softer selection tick', async () => {
  reduceMotion(false);
  await wrap(<Chip testID="c" label="Main entrance" onPress={() => {}} />);
  await fireEvent(screen.getByTestId('c'), 'pressIn');
  expect(Haptics.selectionAsync).toHaveBeenCalled();
});

it('with Reduce Motion on, pages appear without moving and buttons do not shrink', async () => {
  reduceMotion(true);
  await wrap(
    <Screen>
      <Button testID="b" label="Save" onPress={() => {}} />
    </Screen>,
  );
  await fireEvent(screen.getByTestId('b'), 'pressIn');
  const style = StyleSheet.flatten(screen.getByTestId('b').props.style);
  expect(style.transform).toEqual([{ scale: 1 }]); // no dip
  expect(style.opacity).toBe(0.82); // the flash still shows which button was pressed
});
