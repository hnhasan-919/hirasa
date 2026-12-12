import { Platform } from 'react-native';

/** Small key-value store: expo-sqlite/kv-store on phones, localStorage on web previews. */
type KV = { getItem(k: string): Promise<string | null>; setItem(k: string, v: string): Promise<void> };

function webStore(): KV {
  return {
    async getItem(k) {
      return typeof localStorage === 'undefined' ? null : localStorage.getItem(k);
    },
    async setItem(k, v) {
      if (typeof localStorage !== 'undefined') localStorage.setItem(k, v);
    },
  };
}

let store: KV | null = null;
function get(): KV {
  if (store) return store;
  if (Platform.OS === 'web') {
    store = webStore();
  } else {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    store = require('expo-sqlite/kv-store').default as KV;
  }
  return store;
}

export async function loadJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await get().getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export async function saveJSON(key: string, value: unknown) {
  try {
    await get().setItem(key, JSON.stringify(value));
  } catch {
    // Saving settings must never break the app.
  }
}
