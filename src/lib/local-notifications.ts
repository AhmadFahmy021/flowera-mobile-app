/**
 * Notifikasi lokal (tanpa server), mis. sambutan setelah akun dibuat.
 *
 * Berbeda dengan `push-notifications.ts` (push remote butuh token EAS + backend),
 * notifikasi lokal ditampilkan langsung oleh perangkat sehingga tetap jalan
 * offline, di Expo Go Android, dan di simulator iOS. Satu-satunya runtime yang
 * tidak didukung adalah web, jadi loader di sini mengembalikan `null` di web.
 */

import type * as ExpoNotifications from 'expo-notifications';
import { Platform } from 'react-native';

type NotificationsModule = typeof ExpoNotifications;

/** Channel Android khusus notifikasi lokal, terpisah dari channel "Pesanan". */
export const LOCAL_CHANNEL_ID = 'account';

/** Alasan notifikasi lokal tidak tersedia di runtime ini, atau `null` bila ada. */
export const localUnsupportedReason: string | null =
  Platform.OS === 'web' ? 'Notifikasi lokal hanya tersedia di aplikasi Android/iOS.' : null;

let modulePromise: Promise<NotificationsModule | null> | null = null;

/** Muat `expo-notifications` sekali per sesi; `null` bila tidak tersedia. */
export function loadLocalNotifications(): Promise<NotificationsModule | null> {
  if (localUnsupportedReason) return Promise.resolve(null);

  modulePromise ??= import('expo-notifications')
    .then((Notifications) => {
      // Tanpa handler, notifikasi lokal tidak tampil saat aplikasi sedang dibuka.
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
      if (__DEV__) console.warn('[local-notif] expo-notifications tidak tersedia:', error);
      return null;
    });

  return modulePromise;
}

let channelPromise: Promise<void> | null = null;

/**
 * Channel "Info Akun". Harus dibuat sebelum mengirim dan sebelum meminta
 * izin, karena prompt izin Android 13+ baru muncul setelah channel ada.
 */
export async function ensureLocalChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const Notifications = await loadLocalNotifications();
  if (!Notifications) return;

  channelPromise ??= Notifications.setNotificationChannelAsync(LOCAL_CHANNEL_ID, {
    name: 'Info Akun',
    description: 'Kabar seputar akun, misalnya setelah pendaftaran berhasil.',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#8c4a5c',
  })
    .then(() => undefined)
    .catch((error: unknown) => {
      channelPromise = null;
      if (__DEV__) console.warn('[local-notif] Gagal membuat channel info akun:', error);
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

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export type LocalPermission =
  | { status: 'granted' }
  | { status: 'denied'; canAskAgain: boolean }
  | { status: 'unsupported'; reason: string };

/** Periksa izin notifikasi; bila `prompt` dan masih bisa ditanya, tampilkan dialog. */
export async function ensureLocalPermission(prompt: boolean): Promise<LocalPermission> {
  const Notifications = await loadLocalNotifications();
  if (!Notifications) {
    return {
      status: 'unsupported',
      reason: localUnsupportedReason ?? 'Modul notifikasi tidak tersedia di build ini.',
    };
  }

  try {
    await ensureLocalChannel();

    let permission = await Notifications.getPermissionsAsync();
    if (!isGranted(Notifications, permission) && prompt && permission.canAskAgain) {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!isGranted(Notifications, permission)) {
      return { status: 'denied', canAskAgain: permission.canAskAgain };
    }
    return { status: 'granted' };
  } catch (error) {
    if (__DEV__) console.warn('[local-notif] Gagal memeriksa izin:', error);
    return { status: 'unsupported', reason: `Gagal memeriksa izin: ${errorText(error)}` };
  }
}

export interface LocalNotificationContent {
  title: string;
  body: string;
}

export type LocalNotificationResult =
  | { status: 'sent'; id: string }
  | { status: 'denied'; canAskAgain: boolean }
  | { status: 'unsupported'; reason: string }
  | { status: 'error'; reason: string };

/** Tampilkan notifikasi lokal sekarang juga. Tidak pernah melempar error. */
export async function sendLocalNotification(
  content: LocalNotificationContent
): Promise<LocalNotificationResult> {
  const Notifications = await loadLocalNotifications();
  if (!Notifications) {
    return {
      status: 'unsupported',
      reason: localUnsupportedReason ?? 'Modul notifikasi tidak tersedia di build ini.',
    };
  }

  const permission = await ensureLocalPermission(true);
  if (permission.status !== 'granted') return permission;

  try {
    const id = await Notifications.scheduleNotificationAsync({
      // `data` sengaja tanpa `url`/`type: 'order_status'` supaya observer
      // notifikasi tidak salah mengira ini notifikasi pesanan.
      content: { ...content, data: { local: true }, sound: 'default' },
      // Hanya `channelId`, tanpa jadwal = tampil sekarang lewat channel "Info Akun".
      trigger: { channelId: LOCAL_CHANNEL_ID },
    });
    return { status: 'sent', id };
  } catch (error) {
    return { status: 'error', reason: `Gagal mengirim notifikasi: ${errorText(error)}` };
  }
}
