import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * SecureStore rejects values above ~2 KB on some devices, while JWTs can grow
 * past that. Values are split into chunks with the chunk count kept at
 * `<key>__count`.
 */
const CHUNK_SIZE = 1800;
const COUNT_SUFFIX = '__count';

const secureStoreAdapter = {
  async getItem(key: string): Promise<string | null> {
    const countRaw = await SecureStore.getItemAsync(`${key}${COUNT_SUFFIX}`);
    const count = countRaw ? Number.parseInt(countRaw, 10) : 0;

    if (!count) return SecureStore.getItemAsync(key);

    const parts: string[] = [];
    for (let index = 0; index < count; index += 1) {
      const part = await SecureStore.getItemAsync(`${key}__${index}`);
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join('');
  },

  async setItem(key: string, value: string): Promise<void> {
    const previous = Number.parseInt(
      (await SecureStore.getItemAsync(`${key}${COUNT_SUFFIX}`)) ?? '0',
      10
    );
    const nextCount = value.length > CHUNK_SIZE ? Math.ceil(value.length / CHUNK_SIZE) : 0;

    if (nextCount === 0) {
      await SecureStore.setItemAsync(key, value);
    } else {
      for (let index = 0; index < nextCount; index += 1) {
        await SecureStore.setItemAsync(
          `${key}__${index}`,
          value.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE)
        );
      }
      await SecureStore.setItemAsync(`${key}${COUNT_SUFFIX}`, String(nextCount));
    }

    if (previous > nextCount) {
      for (let index = nextCount; index < previous; index += 1) {
        await SecureStore.deleteItemAsync(`${key}__${index}`);
      }
    }
    if (nextCount === 0) {
      await SecureStore.deleteItemAsync(`${key}${COUNT_SUFFIX}`);
    }
  },

  async removeItem(key: string): Promise<void> {
    const count = Number.parseInt(
      (await SecureStore.getItemAsync(`${key}${COUNT_SUFFIX}`)) ?? '0',
      10
    );
    for (let index = 0; index < count; index += 1) {
      await SecureStore.deleteItemAsync(`${key}__${index}`);
    }
    await SecureStore.deleteItemAsync(`${key}${COUNT_SUFFIX}`);
    await SecureStore.deleteItemAsync(key);
  },
};

/** SecureStore is unavailable on web, so the browser uses localStorage. */
const webStorageAdapter = {
  getItem: async (key: string): Promise<string | null> =>
    typeof window === 'undefined' ? null : window.localStorage.getItem(key),
  setItem: async (key: string, value: string): Promise<void> => {
    if (typeof window !== 'undefined') window.localStorage.setItem(key, value);
  },
  removeItem: async (key: string): Promise<void> => {
    if (typeof window !== 'undefined') window.localStorage.removeItem(key);
  },
};

const storage = Platform.OS === 'web' ? webStorageAdapter : secureStoreAdapter;

const ACCESS_KEY = 'flowera_access_token';
const REFRESH_KEY = 'flowera_refresh_token';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export async function readStoredTokens(): Promise<AuthTokens | null> {
  const [accessToken, refreshToken] = await Promise.all([
    storage.getItem(ACCESS_KEY),
    storage.getItem(REFRESH_KEY),
  ]);

  if (!accessToken || !refreshToken) return null;
  return { accessToken, refreshToken };
}

export async function writeStoredTokens(tokens: AuthTokens): Promise<void> {
  await Promise.all([
    storage.setItem(ACCESS_KEY, tokens.accessToken),
    storage.setItem(REFRESH_KEY, tokens.refreshToken),
  ]);
}

export async function clearStoredTokens(): Promise<void> {
  await Promise.all([storage.removeItem(ACCESS_KEY), storage.removeItem(REFRESH_KEY)]);
}
