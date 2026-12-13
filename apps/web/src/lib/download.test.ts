import { describe, expect, it } from 'vitest';
import { storeLinks } from './download';

describe('storeLinks', () => {
  it('is empty until the store links are set', () => {
    expect(storeLinks({})).toEqual({ ios: null, android: null });
  });
  it('accepts only https links on the real store hosts', () => {
    expect(storeLinks({ APP_STORE_URL: 'https://apps.apple.com/app/id000', PLAY_STORE_URL: 'https://play.google.com/store/apps/details?id=x' })).toEqual({
      ios: 'https://apps.apple.com/app/id000',
      android: 'https://play.google.com/store/apps/details?id=x',
    });
    expect(storeLinks({ APP_STORE_URL: 'http://apps.apple.com/x', PLAY_STORE_URL: 'https://evil.example/play' })).toEqual({ ios: null, android: null });
    expect(storeLinks({ APP_STORE_URL: 'not a url' }).ios).toBeNull();
  });
});
