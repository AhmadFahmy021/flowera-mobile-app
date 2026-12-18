import Constants from 'expo-constants';
import { Platform } from 'react-native';

const DEFAULT_API_PORT = 3002;
const API_SUFFIX = '/api';

/** Loopback: di perangkat fisik alamat ini menunjuk perangkat itu sendiri. */
const LOOPBACK_HOST = /^(?:localhost|0\.0\.0\.0|127\.\d+\.\d+\.\d+|\[::1\]|::1)$/;

/** IPv4 privat (RFC1918) dan link-local — bisa dijangkau perangkat di LAN. */
const PRIVATE_IPV4 = /^(?:10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.)/;

function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

/**
 * Base URL for the Flowera REST API.
 *
 * Kalau API berjalan di mesin yang sama dengan Metro, host-nya mengikuti host
 * dev server tempat bundle ini dimuat, bukan IP di `.env`: alamat LAN mesin
 * berubah setiap lease DHCP diperbarui, sedangkan perangkat hanya dijamin bisa
 * menjangkau host yang memberinya bundle. Hanya port yang diambil dari
 * `EXPO_PUBLIC_API_URL`.
 *
 * `EXPO_PUBLIC_API_URL` menunjuk host publik (backend remote) → dipakai apa
 * adanya, juga di release build, dan `EXPO_PUBLIC_API_HOST` diabaikan. API di
 * mesin lain dalam LAN → set `EXPO_PUBLIC_API_HOST`. Mode
 * `expo start --localhost` (adb reverse) tidak
 * membawa IP LAN di manifest, jadi `EXPO_PUBLIC_API_HOST` juga yang dipakai.
 */
function resolveApiBaseUrl(): string {
  // Diparse manual: `new URL` tidak tersedia lengkap di Hermes (Expo Go).
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim() ?? '';
  const configuredHost = /^[a-z][a-z0-9+.-]*:\/\/([^/:?#]+)/i.exec(configured)?.[1] ?? '';
  const port = Number(/^\w+:\/\/[^/:?#]+:(\d+)/.exec(configured)?.[1]) || DEFAULT_API_PORT;

  const isRemoteBackend =
    configuredHost !== '' &&
    !LOOPBACK_HOST.test(configuredHost) &&
    !PRIVATE_IPV4.test(configuredHost);
  if (isRemoteBackend) return stripTrailingSlash(configured);

  const explicitHost = process.env.EXPO_PUBLIC_API_HOST?.trim();
  if (explicitHost) return `http://${explicitHost}:${port}${API_SUFFIX}`;

  if (!__DEV__) {
    return stripTrailingSlash(configured || `http://localhost:${port}${API_SUFFIX}`);
  }

  // Development: ikuti host dev server. Di web itu alamat halaman ini dimuat;
  // di native manifest menyebut host yang dipakai perangkat mengambil bundle.
  const devServerHost =
    (Platform.OS === 'web' && typeof location !== 'undefined' ? location.hostname : '') ||
    Constants.expoConfig?.hostUri?.split(':')[0]?.trim() ||
    '';

  // Host tunnel (`*.exp.direct`) hanya meneruskan port Metro, dan loopback
  // hanya berarti sesuatu kalau port API ikut di-reverse. Jangan jatuh ke IP
  // di `.env` — justru itu yang basi.
  if (PRIVATE_IPV4.test(devServerHost)) {
    return `http://${devServerHost}:${port}${API_SUFFIX}`;
  }

  return `http://localhost:${port}${API_SUFFIX}`;
}

export const ApiBaseUrl = resolveApiBaseUrl();

/**
 * Origin that serves legacy disk uploads (`/uploads/...`).
 *
 * Di development selalu mengikuti `ApiBaseUrl` agar tidak tertinggal saat IP
 * mesin berganti; hanya release build yang memakai `EXPO_PUBLIC_FILE_URL`
 * (mis. saat berkas disajikan CDN terpisah).
 */
const configuredFileUrl = process.env.EXPO_PUBLIC_FILE_URL?.trim();
export const FileBaseUrl = stripTrailingSlash(
  !__DEV__ && configuredFileUrl ? configuredFileUrl : ApiBaseUrl.replace(/\/api$/, '')
);

/**
 * Cascading region data (province → city → district → village).
 * Public API, called directly from the device (no CORS constraint in RN).
 */
export const RegionalApiBaseUrl = stripTrailingSlash(
  process.env.EXPO_PUBLIC_REGIONAL_API_URL ?? 'https://regions-api-m3so.vercel.app/api'
);

/** Absolute URL, data URI, or already-resolved local file: leave untouched. */
const ABSOLUTE_ASSET = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

/**
 * Turns a relative upload path from the API into an absolute image URL.
 *
 * Objek storage (`/avatars/..`, `/products/..`, `stores/..`) disajikan lewat
 * proxy `GET /api/files/<path>` karena endpoint RustFS/S3 biasanya tidak
 * terjangkau dari perangkat. Hanya `/uploads/..` (berkas disk lama) yang
 * diambil langsung dari `FileBaseUrl`.
 */
export function resolveAssetUrl(path?: string | null): string | null {
  if (!path) return null;
  if (ABSOLUTE_ASSET.test(path)) return path;

  const relative = path.startsWith('/') ? path : `/${path}`;

  if (relative.startsWith('/uploads/')) return `${FileBaseUrl}${relative}`;

  return `${ApiBaseUrl}/files${relative}`;
}
