import * as Linking from 'expo-linking';
import { INCIDENT_TYPES, planHelpNow } from '@hirasa/shared';
import { callContact, openEmergencyDialer } from '@/lib/dialer';

jest.mock('expo-linking', () => ({ openURL: jest.fn(() => Promise.resolve(true)) }));
const openURL = Linking.openURL as jest.Mock;

beforeEach(() => openURL.mockClear());

describe('practice mode never dials', () => {
  it.each(INCIDENT_TYPES)('Help now: %s', async (type) => {
    const result = await openEmergencyDialer(planHelpNow({ type, practice: true, immediateDanger: true }));
    expect(result).toBe('practice');
    expect(openURL).not.toHaveBeenCalled();
  });

  it('Next calls: contacts are not dialed', async () => {
    expect(await callContact('555-0101', true)).toBe('practice');
    expect(openURL).not.toHaveBeenCalled();
  });
});

describe('live mode uses the phone dialer', () => {
  it('opens tel:911', async () => {
    expect(await openEmergencyDialer(planHelpNow({ type: 'medical', practice: false }))).toBe('dialed');
    expect(openURL).toHaveBeenCalledWith('tel:911');
  });

  it('reports failure so the screen can say "dial 911 yourself"', async () => {
    openURL.mockRejectedValueOnce(new Error('no dialer'));
    expect(await openEmergencyDialer(planHelpNow({ type: 'fire', practice: false }))).toBe('failed');
  });
});
