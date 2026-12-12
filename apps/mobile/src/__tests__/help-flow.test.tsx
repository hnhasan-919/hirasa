import * as Linking from 'expo-linking';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AppStateProvider } from '@/lib/app-state';
import '@/lib/i18n';

jest.mock('expo-linking', () => ({ ...jest.requireActual('expo-linking'), openURL: jest.fn(() => Promise.resolve(true)) }));
jest.mock('@/lib/storage', () => ({ loadJSON: (_k: string, f: unknown) => Promise.resolve(f), saveJSON: jest.fn() }));
const openURL = Linking.openURL as jest.Mock;

const HelpIndex = require('@/app/help/index').default;
const Call = require('@/app/help/call').default;

function Wrap(C: React.ComponentType) {
  return function Wrapped() {
    return (
      <AppStateProvider>
        <C />
      </AppStateProvider>
    );
  };
}

it('in practice mode (the default), tapping through Help now never opens the dialer', async () => {
  await renderRouter({ index: Wrap(HelpIndex), 'help/call': Wrap(Call) }, { initialUrl: '/' });

  await fireEvent.press(await screen.findByTestId('help-type-armed'));
  expect(await screen.findByTestId('call-911')).toBeTruthy();
  expect(screen.getByText('Practice: pretend to call 911')).toBeTruthy();

  await fireEvent.press(screen.getByTestId('call-911'));
  expect(await screen.findByText('Practice only. No call was made.')).toBeTruthy();
  expect(openURL).not.toHaveBeenCalled();
});
