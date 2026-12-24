import { Platform } from 'react-native';
import { File as ExpoFile } from 'expo-file-system';

import { ApiBaseUrl } from '@/constants/api';
import {
  AuthTokens,
  clearStoredTokens,
  readStoredTokens,
  writeStoredTokens,
} from '@/lib/token-store';

const MISSING_FILE_MESSAGE =
  'Foto tidak ditemukan lagi di perangkat. Silakan pilih ulang fotonya, lalu kirim lagi.';

export class ApiError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  /** Attach the stored session; defaults to true. */
  auth?: boolean;
  signal?: AbortSignal;
  /** Sent as multipart/form-data; `body` is ignored. */
  formData?: FormData;
}

interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
}

interface NestErrorBody {
  message?: string | string[];
  error?: string;
  statusCode?: number;
}

let tokens: AuthTokens | null = null;
let tokensLoaded = false;
let refreshRequest: Promise<AuthTokens | null> | null = null;

export function getApiTokens(): AuthTokens | null {
  return tokens;
}

export function setApiTokens(next: AuthTokens | null): Promise<void> {
  tokens = next;
  tokensLoaded = true;
  return next ? writeStoredTokens(next) : clearStoredTokens();
}

export async function loadApiTokens(): Promise<AuthTokens | null> {
  if (!tokensLoaded) {
    tokens = await readStoredTokens();
    tokensLoaded = true;
  }
  return tokens;
}

async function ensureTokens(): Promise<AuthTokens | null> {
  if (!tokensLoaded) return loadApiTokens();
  return tokens;
}

function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

function errorMessage(body: unknown, status: number): string {
  const nest = body as NestErrorBody | null;
  const message = nest?.message;
  if (Array.isArray(message)) return message.join('\n');
  if (typeof message === 'string' && message.trim()) return message;
  if (typeof nest?.error === 'string' && nest.error.trim()) return nest.error;
  if (status === 401) return 'Sesi kamu sudah berakhir. Silakan masuk kembali.';
  if (status === 403) return 'Kamu tidak punya akses ke data ini.';
  if (status === 404) return 'Data tidak ditemukan.';
  if (status >= 500) return 'Server sedang bermasalah. Coba lagi nanti.';
  return 'Permintaan gagal diproses.';
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * Rotasi token dilakukan backend: kirim refresh token, terima pasangan baru.
 * Satu request rotate dipakai bersama supaya beberapa 401 bersamaan tidak
 * menghabiskan token yang sama dua kali.
 */
async function requestTokens(): Promise<AuthTokens | null> {
  if (refreshRequest) return refreshRequest;

  refreshRequest = (async () => {
    const current = tokens ?? (await loadApiTokens());
    if (!current?.refreshToken) return null;

    try {
      const response = await fetch(`${ApiBaseUrl}/auth/refresh`, {
        method: 'POST',
        headers: { Accept: 'application/json', ...bearer(current.refreshToken) },
      });
      const body = (await parseBody(response)) as Partial<RefreshResponse> | undefined;

      if (!response.ok || !body?.accessToken || !body.refreshToken) {
        await setApiTokens(null);
        return null;
      }

      const next = { accessToken: body.accessToken, refreshToken: body.refreshToken };
      await setApiTokens(next);
      return next;
    } catch {
      return null;
    }
  })().finally(() => {
    refreshRequest = null;
  });

  return refreshRequest;
}

async function send(path: string, options: RequestOptions, current: AuthTokens | null) {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.auth === false || !current ? {} : bearer(current.accessToken)),
  };

  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  return fetch(`${ApiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`, {
    method: options.method ?? 'GET',
    headers,
    body,
    signal: options.signal,
  });
}

/**
 * Calls the Flowera API. On a 401 it refreshes the token pair once and retries
 * the original request; a failed refresh clears the session.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const requiresAuth = options.auth !== false;
  let current = requiresAuth ? await ensureTokens() : null;

  let response: Response;
  try {
    response = await send(path, options, current);

    if (response.status === 401 && requiresAuth && current?.refreshToken) {
      current = await requestTokens();
      if (!current) {
        throw new ApiError(errorMessage(await parseBody(response), 401), 401);
      }
      response = await send(path, options, current);
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    // File hilang di antara pengecekan dan pengiriman: bukan masalah koneksi.
    if (options.formData && /FileNotFound|ENOENT/i.test(String(error))) {
      throw new ApiError(MISSING_FILE_MESSAGE, 0);
    }
    if (__DEV__) {
      console.error(
        `[API] ${options.method ?? 'GET'} ${path} failed before receiving a response`,
        error
      );
    }
    // Fetch melempar TypeError saat server tidak terjangkau; pesannya berbahasa
    // Inggris dan internal, jadi diganti pesan yang bisa ditindaklanjuti.
    throw new ApiError(
      'Tidak dapat menghubungi server. Periksa koneksi internet kamu.',
      0
    );
  }

  const body = await parseBody(response);

  if (!response.ok) {
    throw new ApiError(errorMessage(body, response.status), response.status, body);
  }

  return body as T;
}

/** Rotates the stored token pair so new role claims take effect immediately. */
export async function forceTokenRefresh(): Promise<boolean> {
  const next = await requestTokens();
  return next !== null;
}

/** A React Native file reference accepted by FormData. */
export interface UploadAsset {
  uri: string;
  name?: string;
  type?: string;
}

export function fileFromUri(uri: string, fallbackName = 'upload.jpg'): UploadAsset {
  const fromUri = uri.split('/').pop();
  const name = fromUri && fromUri.includes('.') ? fromUri : fallbackName;
  const extension = name.split('.').pop()?.toLowerCase();
  const type =
    extension === 'png'
      ? 'image/png'
      : extension === 'webp'
        ? 'image/webp'
        : extension === 'heic'
          ? 'image/heic'
          : 'image/jpeg';

  return { uri, name, type };
}

/**
 * Menempelkan berkas ke `FormData`.
 *
 * React Native menerima bentuk `{ uri, name, type }`, sedangkan `FormData` di
 * browser hanya menyerialkan `Blob`/`File` — objek biasa akan terkirim sebagai
 * teks `[object Object]` dan ditolak backend dengan "File upload is required".
 * Karena itu di web `uri` (blob:/data:) diambil dulu sebagai `Blob`.
 */
export async function appendFile(
  form: FormData,
  field: string,
  asset: UploadAsset
): Promise<void> {
  if (Platform.OS !== 'web') {
    const file = new ExpoFile(asset.uri);
    // Foto dari cache picker bisa sudah dibersihkan sistem; tanpa cek ini
    // fetch gagal dengan ENOENT dan pengguna melihat pesan "koneksi internet".
    if (!file.exists) throw new ApiError(MISSING_FILE_MESSAGE, 0);
    form.append(field, file, asset.name ?? file.name);
    return;
  }

  const response = await fetch(asset.uri);
  const blob = await response.blob();
  form.append(
    field,
    new File([blob], asset.name ?? 'upload.jpg', { type: asset.type ?? blob.type })
  );
}
