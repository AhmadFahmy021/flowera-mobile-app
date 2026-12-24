/**
 * Notifikasi lokal & terjadwal (tanpa server).
 *
 * Berbeda dengan `push-notifications.ts` (push remote butuh token EAS + backend),
 * notifikasi lokal murni dijadwalkan oleh OS sehingga tetap jalan offline, di
 * Expo Go Android, dan di simulator iOS. Satu-satunya runtime yang tidak
 * didukung adalah web, jadi loader di sini hanya mengembalikan `null` di web.
 */

import type * as ExpoNotifications from 'expo-notifications';
import { Platform } from 'react-native';

type NotificationsModule = typeof ExpoNotifications;

/** Channel Android khusus notifikasi lokal, terpisah dari channel "Pesanan". */
export const LOCAL_CHANNEL_ID = 'reminders';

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
 * Channel "Pengingat". Harus dibuat sebelum menjadwalkan dan sebelum meminta
 * izin, karena prompt izin Android 13+ baru muncul setelah channel ada.
 */
export async function ensureLocalChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const Notifications = await loadLocalNotifications();
  if (!Notifications) return;

  channelPromise ??= Notifications.setNotificationChannelAsync(LOCAL_CHANNEL_ID, {
    name: 'Pengingat',
    description: 'Notifikasi lokal dan terjadwal: pengingat harian dan timer.',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#8c4a5c',
  })
    .then(() => undefined)
    .catch((error: unknown) => {
      channelPromise = null;
      if (__DEV__) console.warn('[local-notif] Gagal membuat channel pengingat:', error);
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

// ─────────────────────────────────────
// Metadata yang disimpan di `content.data`
// ─────────────────────────────────────

export type LocalNotificationKind = 'instant' | 'timer' | 'daily' | 'date';

/**
 * `data` kita sengaja tanpa `url`/`type: 'order_status'` supaya observer
 * notifikasi tidak salah mengira ini notifikasi pesanan.
 */
export interface LocalNotificationData {
  local: true;
  kind: LocalNotificationKind;
  label: string;
  /** Epoch ms acuan; dipakai untuk menghitung jadwal berikutnya. */
  at?: number;
  hour?: number;
  minute?: number;
}

function readLocalData(data: Record<string, unknown> | undefined): LocalNotificationData | null {
  if (!data || data.local !== true) return null;
  const kind = data.kind;
  if (kind !== 'instant' && kind !== 'timer' && kind !== 'daily' && kind !== 'date') return null;

  return {
    local: true,
    kind,
    label: typeof data.label === 'string' ? data.label : 'Pengingat',
    at: typeof data.at === 'number' ? data.at : undefined,
    hour: typeof data.hour === 'number' ? data.hour : undefined,
    minute: typeof data.minute === 'number' ? data.minute : undefined,
  };
}

export interface LocalNotificationContent {
  title: string;
  body: string;
  /** Keterangan singkat yang ditampilkan di daftar terjadwal. */
  label: string;
}

export type LocalTrigger =
  | { kind: 'instant' }
  | { kind: 'timer'; seconds: number; repeats?: boolean }
  | { kind: 'daily'; hour: number; minute: number }
  | { kind: 'date'; at: Date };

export type LocalScheduleResult =
  | { status: 'scheduled'; id: string }
  | { status: 'denied'; canAskAgain: boolean }
  | { status: 'unsupported'; reason: string }
  | { status: 'error'; reason: string };

/** Jadwalkan notifikasi lokal; `kind: 'instant'` langsung dikirim sekarang. */
export async function scheduleLocalNotification(
  trigger: LocalTrigger,
  content: LocalNotificationContent
): Promise<LocalScheduleResult> {
  const Notifications = await loadLocalNotifications();
  if (!Notifications) {
    return {
      status: 'unsupported',
      reason: localUnsupportedReason ?? 'Modul notifikasi tidak tersedia di build ini.',
    };
  }

  const permission = await ensureLocalPermission(true);
  if (permission.status === 'denied') return permission;
  if (permission.status === 'unsupported') return permission;

  // iOS membangun `UNTimeIntervalNotificationTrigger` dengan selisih waktu negatif
  // bila tanggalnya sudah lewat, jadi tolak lebih awal.
  if (trigger.kind === 'date' && trigger.at.getTime() <= Date.now()) {
    return { status: 'error', reason: 'Waktu yang dipilih sudah lewat.' };
  }

  try {
    const data: LocalNotificationData = {
      local: true,
      kind: trigger.kind,
      label: content.label,
      ...(trigger.kind === 'date'
        ? { at: trigger.at.getTime() }
        : trigger.kind === 'timer'
          ? { at: Date.now() + trigger.seconds * 1000 }
          : trigger.kind === 'daily'
            ? { hour: trigger.hour, minute: trigger.minute }
            : {}),
    };

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: content.title,
        body: content.body,
        data: { ...data },
        sound: 'default',
      },
      trigger: buildTrigger(Notifications, trigger),
    });
    return { status: 'scheduled', id };
  } catch (error) {
    return { status: 'error', reason: `Gagal menjadwalkan notifikasi: ${errorText(error)}` };
  }
}

function buildTrigger(
  Notifications: NotificationsModule,
  trigger: LocalTrigger
): ExpoNotifications.NotificationTriggerInput {
  switch (trigger.kind) {
    case 'instant':
      // `null` = kirim sekarang; `undefined` akan membuat `parseTrigger` melempar.
      return null;
    case 'timer':
      return {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, Math.round(trigger.seconds)),
        repeats: trigger.repeats ?? false,
        channelId: LOCAL_CHANNEL_ID,
      };
    case 'daily':
      return {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: trigger.hour,
        minute: trigger.minute,
        channelId: LOCAL_CHANNEL_ID,
      };
    case 'date':
      return {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: trigger.at,
        channelId: LOCAL_CHANNEL_ID,
      };
  }
}

export interface ScheduledLocalNotification {
  id: string;
  title: string;
  body: string;
  kind: LocalNotificationKind;
  label: string;
  /** Perkiraan waktu berbunyi berikutnya, atau `null` bila tidak bisa dihitung. */
  nextAt: Date | null;
}

async function nextTriggerDate(
  Notifications: NotificationsModule,
  data: LocalNotificationData
): Promise<Date | null> {
  try {
    if (data.kind === 'daily' && data.hour !== undefined && data.minute !== undefined) {
      const next = await Notifications.getNextTriggerDateAsync({
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: data.hour,
        minute: data.minute,
      });
      return next === null ? null : new Date(next);
    }
    if (data.kind === 'timer' && data.at !== undefined) return new Date(data.at);
    if (data.kind === 'date' && data.at !== undefined) return new Date(data.at);
  } catch {
    // Trigger yang tidak lagi valid (mis. tanggal sudah lewat) diabaikan saja.
  }
  return null;
}

/** Daftar notifikasi lokal yang masih terjadwal di OS (bukan push remote). */
export async function listLocalNotifications(): Promise<ScheduledLocalNotification[]> {
  const Notifications = await loadLocalNotifications();
  if (!Notifications) return [];

  try {
    const requests = await Notifications.getAllScheduledNotificationsAsync();
    const items: ScheduledLocalNotification[] = [];

    for (const request of requests) {
      const data = readLocalData(request.content.data);
      if (!data) continue;
      items.push({
        id: request.identifier,
        title: request.content.title ?? 'Pengingat',
        body: request.content.body ?? '',
        kind: data.kind,
        label: data.label,
        nextAt: await nextTriggerDate(Notifications, data),
      });
    }

    return items.sort((a, b) => (a.nextAt?.getTime() ?? 0) - (b.nextAt?.getTime() ?? 0));
  } catch (error) {
    if (__DEV__) console.warn('[local-notif] Gagal membaca daftar terjadwal:', error);
    return [];
  }
}

export async function cancelLocalNotification(id: string): Promise<void> {
  const Notifications = await loadLocalNotifications();
  if (!Notifications) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch (error) {
    if (__DEV__) console.warn('[local-notif] Gagal membatalkan notifikasi:', error);
  }
}

/** Batalkan semua notifikasi lokal terjadwal; mengembalikan jumlah yang dibatalkan. */
export async function cancelAllLocalNotifications(): Promise<number> {
  const Notifications = await loadLocalNotifications();
  if (!Notifications) return 0;

  try {
    const requests = await Notifications.getAllScheduledNotificationsAsync();
    let canceled = 0;
    for (const request of requests) {
      if (!readLocalData(request.content.data)) continue;
      await Notifications.cancelScheduledNotificationAsync(request.identifier);
      canceled += 1;
    }
    return canceled;
  } catch (error) {
    if (__DEV__) console.warn('[local-notif] Gagal membatalkan semua notifikasi:', error);
    return 0;
  }
}
