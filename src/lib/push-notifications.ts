/**
 * Push notification (remote) untuk status pesanan.
 *
 * Alur: buat channel Android → minta izin → ambil Expo push token (butuh
 * `projectId` EAS) → token dikirim ke backend (`src/data/push.ts`). Backend
 * memanggil Expo Push API setiap status pesanan berubah.
 *
 * `expo-notifications` dimuat secara lazy dan semua fungsi di sini no-op bila
 * tidak didukung:
 * - web: tidak ada push notification Expo;
 * - Expo Go Android: push remote dihapus dari Expo Go sejak SDK 53, jadi
 *   butuh development build (`eas build --profile development`).
 */

import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import type * as ExpoNotifications from 'expo-notifications';
import { Platform } from 'react-native';

type NotificationsModule = typeof ExpoNotifications;

/** Harus sama dengan `ORDER_CHANNEL_ID` di backend dan `defaultChannel` plugin. */
export const ORDER_CHANNEL_ID = 'orders';

const IS_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** Alasan push tidak tersedia di runtime ini, atau `null` bila tersedia. */
export const pushUnsupportedReason: string | null =
  Platform.OS !== 'android' && Platform.OS !== 'ios'
    ? 'Push notification hanya tersedia di aplikasi Android/iOS.'
    : Platform.OS === 'android' && IS_EXPO_GO
      ? 'Expo Go tidak mendukung push notification di Android. Pakai development build.'
      : Platform.OS === 'ios' && !Device.isDevice
        ? 'Simulator iOS tidak bisa menerima push notification. Pakai perangkat fisik.'
        : null;

export type PushRegistration =
  | { status: 'registered'; token: string }
  | { status: 'denied'; canAskAgain: boolean }
  | { status: 'unsupported'; reason: string }
  | { status: 'error'; reason: string; token?: string };

let modulePromise: Promise<NotificationsModule | null> | null = null;

/** Muat `expo-notifications` sekali per sesi; `null` bila tidak tersedia. */
export function loadNotifications(): Promise<NotificationsModule | null> {
  // Simulator iOS tetap memuat modul (tap notifikasi lokal masih jalan); web
  // dan Expo Go Android tidak punya push remote sama sekali.
  if (Platform.OS === 'web' || (Platform.OS === 'android' && IS_EXPO_GO)) {
    return Promise.resolve(null);
  }

  modulePromise ??= import('expo-notifications')
    .then((Notifications) => {
      // Notifikasi tetap tampil sebagai banner saat aplikasi sedang dibuka.
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
      return Notifications;
    })
    .catch((error: unknown) => {
      if (__DEV__) console.warn('[push] expo-notifications tidak tersedia:', error);
      return null;
    });

  return modulePromise;
}

let channelPromise: Promise<void> | null = null;

/**
 * Channel "Pesanan". Android tidak menampilkan push yang `channelId`-nya
 * belum ada di perangkat, dan prompt izin Android 13+ baru muncul setelah ada
 * channel — jadi dibuat saat aplikasi dibuka, sebelum minta token.
 */
export async function ensureOrderChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const Notifications = await loadNotifications();
  if (!Notifications) return;

  channelPromise ??= Notifications.setNotificationChannelAsync(ORDER_CHANNEL_ID, {
    name: 'Pesanan',
    description: 'Status pesanan: pembayaran, konfirmasi penjual, pengerjaan, dan pengiriman.',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#8c4a5c',
  })
    .then(() => undefined)
    .catch((error: unknown) => {
      channelPromise = null;
      if (__DEV__) console.warn('[push] Gagal membuat channel notifikasi:', error);
    });

  return channelPromise;
}

function isGranted(
  Notifications: NotificationsModule,
  status: ExpoNotifications.NotificationPermissionsStatus
): boolean {
  return (
    status.granted ||
    status.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL ||
    status.ios?.status === Notifications.IosAuthorizationStatus.EPHEMERAL
  );
}

function easProjectId(): string | undefined {
  const fromConfig = Constants.expoConfig?.extra?.eas?.projectId as unknown;
  const projectId =
    (typeof fromConfig === 'string' ? fromConfig : undefined) ?? Constants.easConfig?.projectId;
  return projectId?.trim() || undefined;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Minta izin (bila `prompt` dan sistem masih mengizinkan) lalu ambil Expo
 * push token. Tidak pernah melempar error.
 */
export async function getExpoPushTokenSafe(prompt: boolean): Promise<PushRegistration> {
  if (pushUnsupportedReason) return { status: 'unsupported', reason: pushUnsupportedReason };

  const Notifications = await loadNotifications();
  if (!Notifications) {
    return { status: 'unsupported', reason: 'Modul notifikasi tidak tersedia di build ini.' };
  }

  try {
    await ensureOrderChannel();

    let permission = await Notifications.getPermissionsAsync();
    if (!isGranted(Notifications, permission) && prompt && permission.canAskAgain) {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!isGranted(Notifications, permission)) {
      return { status: 'denied', canAskAgain: permission.canAskAgain };
    }

    const projectId = easProjectId();
    if (!projectId) {
      return {
        status: 'error',
        reason: 'projectId EAS belum diatur. Jalankan `npx eas-cli@latest init` lalu build ulang.',
      };
    }

    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return { status: 'registered', token: data };
  } catch (error) {
    return { status: 'error', reason: `Gagal mengambil token push: ${errorText(error)}` };
  }
}

// ─────────────────────────────────────
// Payload notifikasi pesanan dari backend
// ─────────────────────────────────────

/** `data` yang dikirim backend (`OrderNotificationService`). */
export interface OrderPushData {
  type: 'order_status';
  event: string;
  status: string;
  orderId: number;
  orderNumber: string;
  audience: 'buyer' | 'seller';
  url: string;
}

/** Hanya path internal yang dikenal yang boleh dibuka dari notifikasi. */
const ALLOWED_URL = /^\/(?:orders|notifications|order\/\d+|seller\/orders|seller\/order\/\d+)$/;

export function readNotificationUrl(data: unknown): string | null {
  const url = (data as { url?: unknown } | null | undefined)?.url;
  return typeof url === 'string' && ALLOWED_URL.test(url) ? url : null;
}

export function readOrderPush(data: unknown): OrderPushData | null {
  const value = data as Partial<Record<keyof OrderPushData, unknown>> | null | undefined;
  if (value?.type !== 'order_status') return null;

  // Data dari FCM bisa tiba sebagai string, jadi angka diparse ulang.
  const orderId = Number(value.orderId);
  const url = readNotificationUrl(value);
  if (!Number.isInteger(orderId) || !url) return null;

  return {
    type: 'order_status',
    event: String(value.event ?? ''),
    status: String(value.status ?? ''),
    orderId,
    orderNumber: String(value.orderNumber ?? ''),
    audience: value.audience === 'seller' ? 'seller' : 'buyer',
    url,
  };
}

type OrderPushListener = (payload: OrderPushData) => void;
const orderPushListeners = new Set<OrderPushListener>();

/** Dipanggil setiap notifikasi pesanan diterima atau di-tap. */
export function subscribeOrderPush(listener: OrderPushListener): () => void {
  orderPushListeners.add(listener);
  return () => {
    orderPushListeners.delete(listener);
  };
}

export function emitOrderPush(payload: OrderPushData): void {
  orderPushListeners.forEach((listener) => listener(payload));
}
